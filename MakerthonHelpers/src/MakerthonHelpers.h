// MakerthonHelpers.h
// Makerthon26 - Patch x ElecSoc
//
// Public API header for the Makerthon Serial Bridge helper library.
// - Inputs (ESP -> Bridge):  INPUT,<A-H>,<0..255>\n
// - Outputs (Bridge -> ESP): OUTPUT,<I-P>,<0..255>\n
// - Debug (ESP -> Bridge):   DEBUG,<any text>\n
//
// Notes for teams:
// - Call Makerthon.run() once per loop to keep outputs updated.
// - Use Makerthon.delay(ms) instead of delay(ms) to avoid missing OUTPUT messages.

#pragma once
#include <Arduino.h>

class MakerthonClass {
public:
  /*
  - Starts the Serial connection and prints a one-line banner.
  - Initializes internal storage for Loveable outputs (channels I-P).
  - Banner format: "<deviceID> | Protocol <protocolVersion>"
  Default baud: 115200
  */
  void begin(const String& deviceID, uint32_t baud = 115200, const String& protocolVersion = "v2.2");

  /*
  - Non-blocking "service" function.
  - Continuously reads any available serial bytes, parses newline-terminated lines,
    and stores any valid OUTPUT,<I-P>,<0..255> values.
  - Call this at least once per loop.
  */
  void run();

  /*
  - Safe delay for Makerthon.
  - Waits for ms milliseconds but continues to call Makerthon.run() during the wait,
    so incoming OUTPUT messages don't get missed if teams use delays.
  */
  void delay(uint32_t ms);

  /*
  - Sends a raw input message to the bridge (ESP -> Bridge).
  - Allowed channels: A-H only.
  - Value is clamped to 0..255.
  - Message format: INPUT,<A-H>,<0..255>\n
  Returns:
  - true  if the message was sent
  - false if channel is invalid (and sends DEBUG message)
  */
  bool sendInput(char inputChannelAtoH, int value0to255);

  /*
  - Convenience wrapper for digital inputs (buttons/switches).
  - Digital only: outputs 0 or 255.
  Default: active LOW for pull-up resistors on buttons, so 255 is sent when button is pressed.
  Set activeLowPin to false to invert this logic.
  Returns:
  - true  if the message was sent
  - false if channel is invalid (and sends DEBUG message)
  */
  bool digitalSend(char inputChannelAtoH, int rawDigitalRead, bool activeLowPin = true);

  /*
  - Convenience wrapper for "already-scaled" analog values.
  - Analog only: sends 0..255.
  - Value is always clamped to 0..255 (even if you pass something outside the range).
  Returns:
  - true  if the message was sent
  - false if channel is invalid (and sends DEBUG message)
  */
  bool analogSend(char inputChannelAtoH, int value0to255);

  /*
  - Sets the default analog range used by mapAnalogTo255(rawAnalogRead).
  - Useful because ESP32 ADC range may differ from Arduino UNO.
  Defaults (after begin):
  - analogMin = 0
  - analogMax = 4095 (ESP32-friendly default)
  */
  void setAnalogRange(int analogMin, int analogMax);

  /*
  - Returns the currently configured default analog minimum.
  */
  int getAnalogMin() const;

  /*
  - Returns the currently configured default analog maximum.
  */
  int getAnalogMax() const;

  /*
  - Maps a raw analog reading to a 0..255 value using the configured analog range.
  - Clamps to 0..255.
  Example:
    int v255 = Makerthon.mapAnalogTo255(analogRead(A0));
  */
  int mapAnalogTo255(int rawAnalogRead);

  /*
  - Maps a raw analog reading to 0..255 using an explicit analog range.
  - Clamps to 0..255.
  Example:
    int v255 = Makerthon.mapAnalogTo255(analogRead(pin), 0, 4095);
  */
  int mapAnalogTo255(int rawAnalogRead, int analogMin, int analogMax);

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
  int digitalDetectAndSend(char inputChannelAtoH, int rawDigitalRead, bool activeLowPin = true);

  /*
  - Detects when a mapped analog (0..255) value changes and sends the new value.
  - Reads a raw analog value (e.g., 0..4095), maps it to 0..255, then sends only on change.
  Returns:
  - 0..255  if change was detected and sent
  - -1      if no change detected (nothing sent)
  - -2      if channel invalid (and sends DEBUG message)
  */
  int analogDetectAndSend(char inputChannelAtoH, int rawAnalogRead);

  /*
  - Detects when a mapped analog (0..255) value changes and sends the new value.
  - Same as analogDetectAndSend(channel, rawAnalogRead) but uses an explicit analog range.
  Returns:
  - 0..255  if change was detected and sent
  - -1      if no change detected (nothing sent)
  - -2      if channel invalid (and sends DEBUG message)
  */
  int analogDetectAndSend(char inputChannelAtoH, int rawAnalogRead, int analogMin, int analogMax);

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
  int analogReceive(char outputChannelItoP);

  /*
  - Returns true if that output channel (I-P) has ever been received since boot.
  - Useful for ignoring default 0 until the first real update arrives.
  Returns:
  - true/false
  */
  bool hasAnalogReceive(char outputChannelItoP);

  /*
  - Returns true if a new OUTPUT update arrived for that channel since the last analogConsume().
  - Useful for event-driven logic without callbacks.
  Returns:
  - true/false
  */
  bool analogAvailable(char outputChannelItoP);

  /*
  - Returns the last known value for that channel (I-P) and clears the "new update" flag.
  Returns:
  - 0..255 if channel valid (I-P)
  - 0      if channel invalid (and sends DEBUG message)
  */
  int analogConsume(char outputChannelItoP);

  /*
  - Sends a debug message to the bridge console.
  - Bridge should print these lines and ignore them for Loveable routing.
  Format:
  - DEBUG,<message>\n
  Notes:
  - Always enabled.
  - Keep messages short to avoid flooding serial.
  */
  void debug(const String& message);

  /*
  - Returns true if the internal line buffer overflowed at least once.
  - This can happen if the bridge sends a line longer than the buffer
    or if there is corrupted serial data.
  Notes:
  - Intended for troubleshooting.
  */
  bool rxOverflowed() const;

private:
  // ----- Protocol constants -----
  static constexpr char kInputMin  = 'A';
  static constexpr char kInputMax  = 'H';
  static constexpr char kOutputMin = 'I';
  static constexpr char kOutputMax = 'P';

  static constexpr uint8_t kOutputCount = 8;   // I..P
  static constexpr int kLineBufferSize = 80;   // plenty for "OUTPUT,X,255" and short debug lines

  // ----- Device / configuration -----
  String _deviceID;
  String _protocolVersion;
  uint32_t _baud = 115200;

  int _analogMin = 0;
  int _analogMax = 4095; // ESP32-friendly default; can be changed via setAnalogRange()

  // ----- Output storage (Bridge -> ESP) -----
  uint8_t _rxValue[kOutputCount];  // last known value for I..P
  bool    _rxSeen[kOutputCount];   // ever received at least once
  bool    _rxDirty[kOutputCount];  // new update since last consume()

  // ----- Change detection storage (per input channel A..H) -----
  int _lastDigital[8];             // per-channel raw digital state (HIGH/LOW)
  int _lastAnalog255[8];           // per-channel mapped 0..255 analog state

  // ----- Serial line buffering -----
  char _lineBuffer[kLineBufferSize];
  int  _lineLen = 0;
  bool _rxOverflow = false;

  // ----- Internal helpers -----
  void printBanner();

  // Reads bytes from Serial and processes any complete lines (non-blocking)
  void updateRx();

  // Parses a single newline-terminated line stored in _lineBuffer
  void parseLine(const char* line);

  // Validation helpers
  bool isValidInputChannel(char inputChannelAtoH) const;
  bool isValidOutputChannel(char outputChannelItoP) const;

  // Channel mapping: I..P -> 0..7, A..H -> 0..7
  int outputIndex(char outputChannelItoP) const;
  int inputIndex(char inputChannelAtoH) const;

  // Utility: clamp any int into 0..255
  uint8_t clampToByte(int value) const;
};

// Global singleton instance (like Serial)
extern MakerthonClass Makerthon;