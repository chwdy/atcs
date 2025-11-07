/**
 * ATCS Arduino Controller
 *
 * Hardware setup:
 * - Motor driver board (L298N or similar) for PWM voltage control
 * - Current sensors for occupation detection
 * - Relay board for switch control
 *
 * Communication protocol:
 * Commands from PC:
 *   SET:blockId:voltage - Set voltage for a block (-12 to +12)
 *   GET:blockId - Request sensor status
 *   SWITCH:switchId:position - Set switch position (0=straight, 1=reverse)
 *
 * Responses to PC:
 *   SENSOR:blockId:status - Sensor status (0=clear, 1=occupied)
 *   ACK:command - Command acknowledged
 *   ERROR:message - Error occurred
 */

#include <Arduino.h>

// Configuration
const int MAX_BLOCKS = 16;
const int MAX_SWITCHES = 8;

// Pin assignments (adjust for your hardware)
// PWM outputs for motor control (voltage control)
const int BLOCK_PWM_PINS[MAX_BLOCKS] = {3, 5, 6, 9, 10, 11, 44, 45, 46, 2, 7, 8, 12, 13, 14, 15};
const int BLOCK_DIR_PINS[MAX_BLOCKS] = {22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 37};

// Analog inputs for current sensing (occupation detection)
const int BLOCK_SENSE_PINS[MAX_BLOCKS] = {A0, A1, A2, A3, A4, A5, A6, A7, A8, A9, A10, A11, A12, A13, A14, A15};

// Digital outputs for switch control
const int SWITCH_PINS[MAX_SWITCHES] = {38, 39, 40, 41, 42, 43, 47, 48};

// Current thresholds
const int OCCUPIED_THRESHOLD = 50; // mA threshold for occupation detection

// Block states
struct Block {
  float voltage;        // -12 to +12
  bool occupied;
  unsigned long lastSenseTime;
};

struct Switch {
  bool position;  // 0 = straight, 1 = reverse
};

Block blocks[MAX_BLOCKS];
Switch switches[MAX_SWITCHES];

// Serial buffer
String inputBuffer = "";

void setup() {
  Serial.begin(115200);

  // Initialize block outputs
  for (int i = 0; i < MAX_BLOCKS; i++) {
    pinMode(BLOCK_PWM_PINS[i], OUTPUT);
    pinMode(BLOCK_DIR_PINS[i], OUTPUT);
    pinMode(BLOCK_SENSE_PINS[i], INPUT);

    blocks[i].voltage = 0;
    blocks[i].occupied = false;
    blocks[i].lastSenseTime = 0;

    // Start with all blocks off
    analogWrite(BLOCK_PWM_PINS[i], 0);
    digitalWrite(BLOCK_DIR_PINS[i], LOW);
  }

  // Initialize switch outputs
  for (int i = 0; i < MAX_SWITCHES; i++) {
    pinMode(SWITCH_PINS[i], OUTPUT);
    switches[i].position = 0;
    digitalWrite(SWITCH_PINS[i], LOW);
  }

  Serial.println("ATCS Arduino Controller Ready");
}

void loop() {
  // Read serial commands
  while (Serial.available() > 0) {
    char c = Serial.read();
    if (c == '\n') {
      processCommand(inputBuffer);
      inputBuffer = "";
    } else {
      inputBuffer += c;
    }
  }

  // Read sensors periodically
  readSensors();

  // Small delay
  delay(10);
}

void processCommand(String command) {
  command.trim();
  if (command.length() == 0) return;

  // Parse command
  int firstColon = command.indexOf(':');
  if (firstColon == -1) {
    Serial.println("ERROR:Invalid command format");
    return;
  }

  String cmd = command.substring(0, firstColon);
  String args = command.substring(firstColon + 1);

  if (cmd == "SET") {
    // SET:blockId:voltage
    int secondColon = args.indexOf(':');
    if (secondColon == -1) {
      Serial.println("ERROR:Invalid SET format");
      return;
    }

    String blockIdStr = args.substring(0, secondColon);
    String voltageStr = args.substring(secondColon + 1);

    int blockId = parseBlockId(blockIdStr);
    float voltage = voltageStr.toFloat();

    if (blockId >= 0 && blockId < MAX_BLOCKS) {
      setBlockVoltage(blockId, voltage);
      Serial.println("ACK:SET:" + blockIdStr);
    } else {
      Serial.println("ERROR:Invalid block ID");
    }

  } else if (cmd == "GET") {
    // GET:blockId
    int blockId = parseBlockId(args);
    if (blockId >= 0 && blockId < MAX_BLOCKS) {
      sendSensorStatus(blockId);
    } else {
      Serial.println("ERROR:Invalid block ID");
    }

  } else if (cmd == "SWITCH") {
    // SWITCH:switchId:position
    int secondColon = args.indexOf(':');
    if (secondColon == -1) {
      Serial.println("ERROR:Invalid SWITCH format");
      return;
    }

    String switchIdStr = args.substring(0, secondColon);
    String positionStr = args.substring(secondColon + 1);

    int switchId = parseSwitchId(switchIdStr);
    int position = positionStr.toInt();

    if (switchId >= 0 && switchId < MAX_SWITCHES) {
      setSwitchPosition(switchId, position);
      Serial.println("ACK:SWITCH:" + switchIdStr);
    } else {
      Serial.println("ERROR:Invalid switch ID");
    }

  } else if (cmd == "ESTOP") {
    // Emergency stop
    emergencyStop();
    Serial.println("ACK:ESTOP");

  } else {
    Serial.println("ERROR:Unknown command: " + cmd);
  }
}

void setBlockVoltage(int blockId, float voltage) {
  blocks[blockId].voltage = voltage;

  // Convert voltage (-12 to +12) to PWM (0-255) and direction
  bool direction = voltage >= 0;
  float absVoltage = abs(voltage);

  // Clamp to 12V max
  if (absVoltage > 12.0) absVoltage = 12.0;

  // Convert to PWM (0-255)
  int pwmValue = (int)((absVoltage / 12.0) * 255.0);

  // Set direction
  digitalWrite(BLOCK_DIR_PINS[blockId], direction ? HIGH : LOW);

  // Set PWM
  analogWrite(BLOCK_PWM_PINS[blockId], pwmValue);
}

void setSwitchPosition(int switchId, int position) {
  switches[switchId].position = position;

  // Pulse the relay to switch position
  // Different switch mechanisms may require different control methods
  // This is a simple on/off control
  digitalWrite(SWITCH_PINS[switchId], position ? HIGH : LOW);

  // For momentary switches, you might need a pulse:
  // digitalWrite(SWITCH_PINS[switchId], HIGH);
  // delay(50);
  // digitalWrite(SWITCH_PINS[switchId], LOW);
}

void readSensors() {
  unsigned long now = millis();

  for (int i = 0; i < MAX_BLOCKS; i++) {
    // Read every 100ms
    if (now - blocks[i].lastSenseTime < 100) continue;
    blocks[i].lastSenseTime = now;

    // Read current sensor
    int rawValue = analogRead(BLOCK_SENSE_PINS[i]);

    // Convert to current (depends on your sensor)
    // Assuming ACS712-05B: 185mV/A, centered at 2.5V
    // float voltage = (rawValue / 1024.0) * 5.0;
    // float current = ((voltage - 2.5) / 0.185) * 1000.0; // mA

    // Simplified: just check if above threshold
    bool occupied = rawValue > OCCUPIED_THRESHOLD;

    // If status changed, send update
    if (occupied != blocks[i].occupied) {
      blocks[i].occupied = occupied;
      sendSensorStatus(i);
    }
  }
}

void sendSensorStatus(int blockId) {
  Serial.print("SENSOR:block");
  Serial.print(blockId);
  Serial.print(":");
  Serial.println(blocks[blockId].occupied ? "1" : "0");
}

void emergencyStop() {
  for (int i = 0; i < MAX_BLOCKS; i++) {
    analogWrite(BLOCK_PWM_PINS[i], 0);
    blocks[i].voltage = 0;
  }
}

int parseBlockId(String blockIdStr) {
  // Parse "block0", "block1", etc.
  if (blockIdStr.startsWith("block")) {
    return blockIdStr.substring(5).toInt();
  }
  return blockIdStr.toInt();
}

int parseSwitchId(String switchIdStr) {
  // Parse "switch0", "switch1", etc.
  if (switchIdStr.startsWith("switch")) {
    return switchIdStr.substring(6).toInt();
  }
  return switchIdStr.toInt();
}
