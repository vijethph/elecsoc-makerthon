// Makerthon.cpp
// Implementation file for Makerthon Serial Bridge helper library.

#include "MakerthonHelpers.h"

MakerthonClass Makerthon;

/*
- Starts the Serial connection and prints a one-line banner.
- Initializes internal storage for Loveable outputs (channels I-P).
- Banner format: "<deviceID> | Protocol <protocolVersion>"
Default baud: 115200
*/
void MakerthonClass::begin(const String& deviceID, uint32_t baud, const String& protocolVersion) {
  _deviceID = deviceID;
  _baud = baud;
  _protocolVersion = protocolVersion;

  Serial.begin(_baud);
  delay(50);

  printBanner();

  // Initialize output storage (I..P)
  for (uint8_t i = 0; i < kOutputCount; i++) {
    _rxValue[i] = 0;
    _rxSeen[i] = false;
    _rxDirty[i] = false;
  }

  // Initialize change detection storage (A..H)
  for (int i = 0; i < 8; i++) {
    _lastDigital[i] = -1;
    _lastAnalog255[i] = -1;
  }

  // Line buffer
  _lineLen = 0;
  _rxOverflow = false;

  // Default analog range (ESP32-friendly). Can be overridden by setAnalogRange().
  _analogMin = 0;
  _analogMax = 4095;
}

/*
- Non-blocking "service" function.
- Continuously reads any available serial bytes, parses newline-terminated lines,
  and stores any valid OUTPUT,<I-P>,<0..255> values.
- Call this at least once per loop.
*/
void MakerthonClass::run() {
  updateRx();
}

/*
- Safe delay for Makerthon.
- Waits for ms milliseconds but continues to call Makerthon.run() during the wait,
  so incoming OUTPUT messages don't get missed if teams use delays.
*/
void MakerthonClass::delay(uint32_t ms) {
  const uint32_t startMs = millis();
  while ((millis() - startMs) < ms) {
    updateRx();
    yield(); // cooperative on ESP32; harmless elsewhere
  }
}

/*
- Sends a raw input message to the bridge (ESP -> Bridge).
- Allowed channels: A-H only.
- Value is clamped to 0..255.
- Message format: INPUT,<A-H>,<0..255>\n
Returns:
- true  if the message was sent
- false if channel is invalid (and sends DEBUG message)
*/
bool MakerthonClass::sendInput(char inputChannelAtoH, int value0to255) {
  if (!isValidInputChannel(inputChannelAtoH)) {
    debug(String("Invalid input channel: ") + inputChannelAtoH + " (valid A-H)");
    return false;
  }

  const uint8_t v = clampToByte(value0to255);

  Serial.print("INPUT,");
  Serial.print(inputChannelAtoH);
  Serial.print(",");
  Serial.println(v);

  return true;
}

/*
- Convenience wrapper for digital inputs (buttons/switches).
- Digital only: outputs 0 or 255.
Default: active LOW for pull-up resistors on buttons, so 255 is sent when button is pressed.
Set activeLowPin to false to invert this logic.
Returns:
- true  if the message was sent
- false if channel is invalid (and sends DEBUG message)
*/
bool MakerthonClass::digitalSend(char inputChannelAtoH, int rawDigitalRead, bool activeLowPin) {
  // activeLow: LOW -> 255, HIGH -> 0
  // activeHigh: HIGH -> 255, LOW -> 0
  const int v = activeLowPin
                  ? (rawDigitalRead == LOW ? 255 : 0)
                  : (rawDigitalRead == HIGH ? 255 : 0);

  return sendInput(inputChannelAtoH, v);
}

/*
- Convenience wrapper for "already-scaled" analog values.
- Analog only: sends 0..255.
- Value is always clamped to 0..255 (even if you pass something outside the range).
Returns:
- true  if the message was sent
- false if channel is invalid (and sends DEBUG message)
*/
bool MakerthonClass::analogSend(char inputChannelAtoH, int value0to255) {
  // Even if the caller passes a raw ADC reading by mistake, this will clamp and
  // make the bug obvious (it will stick at 255). Correct usage is mapAnalogTo255() first.
  return sendInput(inputChannelAtoH, value0to255);
}

/*
- Sets the default analog range used by mapAnalogTo255(rawAnalogRead).
- Useful because ESP32 ADC range may differ from Arduino UNO.
Defaults (after begin):
- analogMin = 0
- analogMax = 4095 (ESP32-friendly default)
*/
void MakerthonClass::setAnalogRange(int analogMin, int analogMax) {
  if (analogMax <= analogMin) {
    debug("setAnalogRange ignored: analogMax must be > analogMin");
    return;
  }
  _analogMin = analogMin;
  _analogMax = analogMax;
}

/*
- Returns the currently configured default analog minimum.
*/
int MakerthonClass::getAnalogMin() const {
  return _analogMin;
}

/*
- Returns the currently configured default analog maximum.
*/
int MakerthonClass::getAnalogMax() const {
  return _analogMax;
}

/*
- Maps a raw analog reading to a 0..255 value using the configured analog range.
- Clamps to 0..255.
Example:
  int v255 = Makerthon.mapAnalogTo255(analogRead(A0));
*/
int MakerthonClass::mapAnalogTo255(int rawAnalogRead) {
  return mapAnalogTo255(rawAnalogRead, _analogMin, _analogMax);
}

/*
- Maps a raw analog reading to 0..255 using an explicit analog range.
- Clamps to 0..255.
Example:
  int v255 = Makerthon.mapAnalogTo255(analogRead(pin), 0, 4095);
*/
int MakerthonClass::mapAnalogTo255(int rawAnalogRead, int analogMin, int analogMax) {
  if (analogMax <= analogMin) {
    debug("mapAnalogTo255: invalid analog range (analogMax must be > analogMin)");
    return 0;
  }

  // Clamp raw read into the expected range first (keeps mapping stable)
  long x = rawAnalogRead;
  if (x < analogMin) x = analogMin;
  if (x > analogMax) x = analogMax;

  // Map to 0..255 using integer math
  const long inSpan = (long)analogMax - (long)analogMin;
  const long outSpan = 255;

  const long scaled = ((x - analogMin) * outSpan) / inSpan; // 0..255
  int v = (int)scaled;

  // Final safety clamp
  if (v < 0) v = 0;
  if (v > 255) v = 255;
  return v;
}

/*
- Detects when a digital value changes and sends the new value on the selected channel.
- Digital only: outputs 0 or 255 (via digitalSend).
Default: active LOW for pull-up resistors on buttons, so 255 is sent when button is pressed.
Set activeLowPin to false to invert this logic.
Returns:
- 0 or 255 if change was detected and sent
- -1      if no change detected (nothing sent)
- -2      if channel invalid (and sends DEBUG message)
*/
int MakerthonClass::digitalDetectAndSend(char inputChannelAtoH, int rawDigitalRead, bool activeLowPin) {
  if (!isValidInputChannel(inputChannelAtoH)) {
    debug(String("Invalid input channel for digitalDetectAndSend: ") + inputChannelAtoH + " (valid A-H)");
    return -2;
  }

  const int idx = inputIndex(inputChannelAtoH);
  if (idx < 0) return -2;

  if (_lastDigital[idx] != rawDigitalRead) {
    _lastDigital[idx] = rawDigitalRead;

    // Calculate the value that will be sent (0 or 255) so caller can use it if desired.
    const int sent = activeLowPin
                       ? (rawDigitalRead == LOW ? 255 : 0)
                       : (rawDigitalRead == HIGH ? 255 : 0);

    (void)digitalSend(inputChannelAtoH, rawDigitalRead, activeLowPin);
    return sent;
  }

  return -1;
}

/*
- Detects when a mapped analog (0..255) value changes and sends the new value.
- Reads a raw analog value (e.g., 0..4095), maps it to 0..255, then sends only on change.
Returns:
- 0..255  if change was detected and sent
- -1      if no change detected (nothing sent)
- -2      if channel invalid (and sends DEBUG message)
*/
int MakerthonClass::analogDetectAndSend(char inputChannelAtoH, int rawAnalogRead) {
  return analogDetectAndSend(inputChannelAtoH, rawAnalogRead, _analogMin, _analogMax);
}

/*
- Detects when a mapped analog (0..255) value changes and sends the new value.
- Same as analogDetectAndSend(channel, rawAnalogRead) but uses an explicit analog range.
Returns:
- 0..255  if change was detected and sent
- -1      if no change detected (nothing sent)
- -2      if channel invalid (and sends DEBUG message)
*/
int MakerthonClass::analogDetectAndSend(char inputChannelAtoH, int rawAnalogRead, int analogMin, int analogMax) {
  if (!isValidInputChannel(inputChannelAtoH)) {
    debug(String("Invalid input channel for analogDetectAndSend: ") + inputChannelAtoH + " (valid A-H)");
    return -2;
  }

  const int idx = inputIndex(inputChannelAtoH);
  if (idx < 0) return -2;

  const int v255 = mapAnalogTo255(rawAnalogRead, analogMin, analogMax);

  if (_lastAnalog255[idx] != v255) {
    _lastAnalog255[idx] = v255;
    (void)analogSend(inputChannelAtoH, v255);
    return v255;
  }

  return -1;
}

/*
- Reads the last known Loveable output value for the selected channel.
- Outputs from Loveable are strictly channels I-P (8 channels).
- Value is always 0..255.
Returns:
- 0..255 if channel is valid (I-P)
- 0      if channel invalid (and sends DEBUG message)
Notes:
- Values are updated when Makerthon.run() processes incoming OUTPUT lines.
*/
int MakerthonClass::analogReceive(char outputChannelItoP) {
  if (!isValidOutputChannel(outputChannelItoP)) {
    debug(String("Invalid output channel read: ") + outputChannelItoP + " (valid I-P)");
    return 0;
  }
  const int idx = outputIndex(outputChannelItoP);
  if (idx < 0) return 0;
  return (int)_rxValue[idx];
}

/*
- Returns true if that output channel (I-P) has ever been received since boot.
- Useful for ignoring default 0 until the first real update arrives.
Returns:
- true/false
*/
bool MakerthonClass::hasAnalogReceive(char outputChannelItoP) {
  if (!isValidOutputChannel(outputChannelItoP)) {
    debug(String("Invalid output channel for hasAnalogReceive: ") + outputChannelItoP + " (valid I-P)");
    return false;
  }
  const int idx = outputIndex(outputChannelItoP);
  if (idx < 0) return false;
  return _rxSeen[idx];
}

/*
- Returns true if a new OUTPUT update arrived for that channel since the last analogConsume().
- Useful for event-driven logic without callbacks.
Returns:
- true/false
*/
bool MakerthonClass::analogAvailable(char outputChannelItoP) {
  if (!isValidOutputChannel(outputChannelItoP)) {
    debug(String("Invalid output channel for analogAvailable: ") + outputChannelItoP + " (valid I-P)");
    return false;
  }
  const int idx = outputIndex(outputChannelItoP);
  if (idx < 0) return false;
  return _rxDirty[idx];
}

/*
- Returns the last known value for that channel (I-P) and clears the "new update" flag.
Returns:
- 0..255 if channel valid (I-P)
- 0      if channel invalid (and sends DEBUG message)
*/
int MakerthonClass::analogConsume(char outputChannelItoP) {
  if (!isValidOutputChannel(outputChannelItoP)) {
    debug(String("Invalid output channel for analogConsume: ") + outputChannelItoP + " (valid I-P)");
    return 0;
  }
  const int idx = outputIndex(outputChannelItoP);
  if (idx < 0) return 0;

  _rxDirty[idx] = false;
  return (int)_rxValue[idx];
}

/*
- Sends a debug message to the bridge console.
- Bridge should print these lines and ignore them for Loveable routing.
Format:
- DEBUG,<message>\n
Notes:
- Always enabled.
- Keep messages short to avoid flooding serial.
*/
void MakerthonClass::debug(const String& message) {
  Serial.print("DEBUG,");
  Serial.println(message);
}

/*
- Returns true if the internal line buffer overflowed at least once.
- This can happen if the bridge sends a line longer than the buffer
  or if there is corrupted serial data.
Notes:
- Intended for troubleshooting.
*/
bool MakerthonClass::rxOverflowed() const {
  return _rxOverflow;
}

// ------------------------- Private helpers -------------------------

void MakerthonClass::printBanner() {
  Serial.print(_deviceID);
  Serial.print(" | Protocol ");
  Serial.print(_protocolVersion);
  Serial.println();
}

void MakerthonClass::updateRx() {
  while (Serial.available() > 0) {
    const char c = (char)Serial.read();

    // Ignore CR (Windows newlines)
    if (c == '\r') continue;

    // End of line -> parse
    if (c == '\n') {
      _lineBuffer[_lineLen] = '\0';
      if (_lineLen > 0) parseLine(_lineBuffer);
      _lineLen = 0;
      continue;
    }

    // If we've previously overflowed, we keep discarding until newline resets _lineLen.
    if (_lineLen >= (kLineBufferSize - 1)) {
      _rxOverflow = true;
      continue;
    }

    _lineBuffer[_lineLen++] = c;
  }
}

void MakerthonClass::parseLine(const char* line) {
  // We only store OUTPUT lines.
  // Expected: OUTPUT,<I-P>,<0..255>
  if (strncmp(line, "OUTPUT,", 7) != 0) {
    // Ignore DEBUG, INPUT, or anything else.
    return;
  }

  const char* p = line + 7; // should point to channel char
  if (*p == '\0') return;

  const char ch = *p;

  // Find second comma (after channel)
  const char* comma2 = strchr(p, ',');
  if (!comma2) return;

  const char* valueStr = comma2 + 1;
  if (*valueStr == '\0') return;

  const int valueInt = atoi(valueStr);
  if (valueInt < 0 || valueInt > 255) return;

  if (!isValidOutputChannel(ch)) return;

  const int idx = outputIndex(ch);
  if (idx < 0) return;

  const uint8_t v = (uint8_t)valueInt;
  _rxValue[idx] = v;
  _rxSeen[idx] = true;
  _rxDirty[idx] = true;
}

bool MakerthonClass::isValidInputChannel(char inputChannelAtoH) const {
  return (inputChannelAtoH >= kInputMin && inputChannelAtoH <= kInputMax);
}

bool MakerthonClass::isValidOutputChannel(char outputChannelItoP) const {
  return (outputChannelItoP >= kOutputMin && outputChannelItoP <= kOutputMax);
}

int MakerthonClass::outputIndex(char outputChannelItoP) const {
  if (!isValidOutputChannel(outputChannelItoP)) return -1;
  return (int)(outputChannelItoP - kOutputMin); // I->0 ... P->7
}

int MakerthonClass::inputIndex(char inputChannelAtoH) const {
  if (!isValidInputChannel(inputChannelAtoH)) return -1;
  return (int)(inputChannelAtoH - kInputMin); // A->0 ... H->7
}

uint8_t MakerthonClass::clampToByte(int value) const {
  if (value < 0) return 0;
  if (value > 255) return 255;
  return (uint8_t)value;
}