#include <MakerthonHelpers.h>
#include <Servo.h>

const int potPin   = A0;  // pot wiper
const int servoPin = 9;

Servo myServo;

void setup() {
  Makerthon.begin("ESP_TEAM1");

  // For ESP32-style ADC ranges (change if needed)
  Makerthon.setAnalogRange(0, 4095);

  myServo.attach(servoPin);
}

void loop() {
  Makerthon.run();

  // Send pot value on INPUT channel B (0..255), only when mapped value changes
  Makerthon.analogDetectAndSend('B', analogRead(potPin));

  // Loveable controls servo on OUTPUT channel I (0..255)
  int v = Makerthon.analogReceive('I');
  int angle = map(v, 0, 255, 0, 180);
  myServo.write(angle);

  Makerthon.delay(5);
}