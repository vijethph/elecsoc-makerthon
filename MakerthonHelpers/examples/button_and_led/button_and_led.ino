#include <MakerthonHelpers.h>

const int buttonPin = 2;     // pull-up button
const int ledPin    = 5;     // PWM-capable pin

void setup() {
  Makerthon.begin("ESP_TEAM1");
  pinMode(buttonPin, INPUT_PULLUP);
  pinMode(ledPin, OUTPUT);
}

void loop() {
  Makerthon.run();  // keep OUTPUT channels updated

  // Send button state on INPUT channel A (0/255), only when it changes
  Makerthon.digitalDetectAndSend('A', digitalRead(buttonPin), true);

  // Loveable controls brightness on OUTPUT channel J (0..255)
  analogWrite(ledPin, Makerthon.analogReceive('J'));

  Makerthon.delay(10); // safe delay (keeps parsing serial)
}