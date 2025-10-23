/**
 * Hardware Interface for controlling track blocks and reading sensors
 * Supports both Arduino and Raspberry Pi
 *
 * Communication protocol:
 * Arduino: Serial communication over USB
 * Raspberry Pi: Direct GPIO control or Serial
 */
class HardwareInterface {
  constructor(config = {}) {
    this.type = config.type || 'mock'; // 'arduino', 'raspberry-pi', 'mock'
    this.port = config.port || null;
    this.connected = false;

    // Track output mappings
    // Maps block/switch IDs to hardware pins/addresses
    this.outputMap = new Map(); // blockId -> {pin: number, channel: number}

    // Input sensor mappings
    // Maps block/switch IDs to sensor pins
    this.inputMap = new Map(); // blockId -> {pin: number}

    // Current voltage outputs
    this.voltageOutputs = new Map(); // blockId -> voltage

    // Sensor readings
    this.sensorReadings = new Map(); // blockId -> boolean (occupied)

    // Serial connection (for Arduino or RPi serial)
    this.serial = null;
    this.commandQueue = [];
  }

  /**
   * Initialize hardware connection
   */
  async connect() {
    switch (this.type) {
      case 'arduino':
        await this.connectArduino();
        break;
      case 'raspberry-pi':
        await this.connectRaspberryPi();
        break;
      case 'mock':
        this.connectMock();
        break;
      default:
        throw new Error(`Unknown hardware type: ${this.type}`);
    }
  }

  /**
   * Connect to Arduino via serial
   */
  async connectArduino() {
    if (typeof window !== 'undefined' && 'serial' in navigator) {
      // Web Serial API (for browser-based control)
      try {
        this.serial = await navigator.serial.requestPort();
        await this.serial.open({ baudRate: 115200 });
        this.connected = true;
        console.log('Connected to Arduino via Web Serial');

        // Start reading sensor data
        this.startSerialReader();
      } catch (error) {
        console.error('Failed to connect to Arduino:', error);
        throw error;
      }
    } else if (typeof require !== 'undefined') {
      // Node.js with serialport library
      try {
        const { SerialPort } = require('serialport');
        this.serial = new SerialPort({
          path: this.port || '/dev/ttyACM0',
          baudRate: 115200
        });

        this.serial.on('open', () => {
          this.connected = true;
          console.log('Connected to Arduino via SerialPort');
        });

        this.serial.on('data', (data) => {
          this.processSerialData(data.toString());
        });

        this.serial.on('error', (err) => {
          console.error('Serial port error:', err);
        });
      } catch (error) {
        console.error('Failed to initialize SerialPort:', error);
        throw error;
      }
    } else {
      throw new Error('No serial communication method available');
    }
  }

  /**
   * Connect to Raspberry Pi GPIO
   */
  async connectRaspberryPi() {
    // This would use a library like pigpio or onoff for GPIO control
    console.log('Raspberry Pi GPIO control not yet implemented');
    console.log('Will use mock interface for now');
    this.connectMock();
  }

  /**
   * Connect mock interface for testing
   */
  connectMock() {
    this.connected = true;
    console.log('Using mock hardware interface');

    // Simulate sensor updates
    setInterval(() => {
      // Randomly update some sensors for testing
      this.sensorReadings.forEach((value, blockId) => {
        if (Math.random() < 0.01) { // 1% chance to change
          this.sensorReadings.set(blockId, !value);
        }
      });
    }, 1000);
  }

  /**
   * Read serial data from Arduino
   */
  async startSerialReader() {
    const reader = this.serial.readable.getReader();
    let buffer = '';

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        const text = new TextDecoder().decode(value);
        buffer += text;

        // Process complete lines
        const lines = buffer.split('\n');
        buffer = lines.pop();

        for (const line of lines) {
          this.processSerialData(line.trim());
        }
      }
    } catch (error) {
      console.error('Serial read error:', error);
    } finally {
      reader.releaseLock();
    }
  }

  /**
   * Process incoming serial data from Arduino
   * Expected format: "SENSOR:blockId:status" or "ACK:command"
   */
  processSerialData(data) {
    if (!data) return;

    const parts = data.split(':');
    if (parts.length < 2) return;

    const command = parts[0];

    switch (command) {
      case 'SENSOR':
        // SENSOR:blockId:1 or SENSOR:blockId:0
        if (parts.length >= 3) {
          const blockId = parts[1];
          const occupied = parts[2] === '1';
          this.sensorReadings.set(blockId, occupied);
        }
        break;

      case 'ACK':
        // Acknowledgment from Arduino
        console.log('Arduino ACK:', parts[1]);
        break;

      case 'ERROR':
        console.error('Arduino ERROR:', parts.slice(1).join(':'));
        break;

      default:
        console.log('Unknown command from Arduino:', data);
    }
  }

  /**
   * Map a block to hardware output
   */
  mapBlockOutput(blockId, pin, channel = 0) {
    this.outputMap.set(blockId, { pin, channel });
    this.voltageOutputs.set(blockId, 0);
  }

  /**
   * Map a block to sensor input
   */
  mapBlockInput(blockId, pin) {
    this.inputMap.set(blockId, { pin });
    this.sensorReadings.set(blockId, false);
  }

  /**
   * Set voltage for a block
   * @param {string} blockId - Block ID
   * @param {number} voltage - Voltage to set (-12 to +12)
   */
  async setVoltage(blockId, voltage) {
    const mapping = this.outputMap.get(blockId);
    if (!mapping) {
      console.warn(`No hardware mapping for block ${blockId}`);
      return;
    }

    this.voltageOutputs.set(blockId, voltage);

    // Send command to hardware
    await this.sendCommand(`SET:${blockId}:${voltage}`);
  }

  /**
   * Read occupation sensor for a block
   */
  isBlockOccupied(blockId) {
    return this.sensorReadings.get(blockId) || false;
  }

  /**
   * Send command to hardware
   */
  async sendCommand(command) {
    if (!this.connected) {
      console.warn('Hardware not connected, queuing command:', command);
      this.commandQueue.push(command);
      return;
    }

    switch (this.type) {
      case 'arduino':
        await this.sendSerialCommand(command);
        break;
      case 'raspberry-pi':
        // Direct GPIO control
        break;
      case 'mock':
        console.log('Mock hardware command:', command);
        break;
    }
  }

  /**
   * Send command via serial
   */
  async sendSerialCommand(command) {
    const data = command + '\n';

    if (typeof window !== 'undefined' && this.serial && this.serial.writable) {
      // Web Serial API
      const writer = this.serial.writable.getWriter();
      await writer.write(new TextEncoder().encode(data));
      writer.releaseLock();
    } else if (this.serial && this.serial.write) {
      // Node.js SerialPort
      this.serial.write(data);
    }
  }

  /**
   * Emergency stop - cut power to all blocks
   */
  async emergencyStop() {
    console.log('EMERGENCY STOP');
    const stopPromises = [];

    for (const blockId of this.outputMap.keys()) {
      stopPromises.push(this.setVoltage(blockId, 0));
    }

    await Promise.all(stopPromises);
  }

  /**
   * Disconnect from hardware
   */
  async disconnect() {
    await this.emergencyStop();

    if (this.serial && this.serial.close) {
      await this.serial.close();
    }

    this.connected = false;
  }

  /**
   * Get status of all outputs and inputs
   */
  getStatus() {
    return {
      connected: this.connected,
      type: this.type,
      outputs: Array.from(this.voltageOutputs.entries()).map(([id, voltage]) => ({
        id,
        voltage,
        mapping: this.outputMap.get(id)
      })),
      sensors: Array.from(this.sensorReadings.entries()).map(([id, occupied]) => ({
        id,
        occupied,
        mapping: this.inputMap.get(id)
      }))
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = HardwareInterface;
}
