/**
 * Train model representing a locomotive or train set
 */
class Train {
  constructor(id, config = {}) {
    this.id = id;
    this.type = 'train';
    this.name = config.name || `Train ${id}`;

    // Physical properties
    this.length = config.length || 150; // in mm
    this.minCurveRadius = config.minCurveRadius || 0; // Minimum curve radius this train can handle

    // Voltage to speed mapping
    // Different trains respond differently to voltage
    this.voltageSpeedMap = config.voltageSpeedMap || {
      3: 0,    // Lights only
      4: 10,   // Very slow start
      6: 30,
      8: 50,
      10: 70,
      12: 100  // Max speed
    };

    // Current state
    this.currentBlockId = null;
    this.currentVoltage = 0;
    this.currentSpeed = 0; // Scale km/h
    this.direction = 'forward'; // 'forward' or 'backward'

    // Route
    this.routeId = null;
    this.destination = null;

    // Position tracking
    this.positionInBlock = 0; // mm from start of block
    this.lastUpdateTime = Date.now();
  }

  /**
   * Calculate speed from voltage using the train's specific mapping
   */
  voltageToSpeed(voltage) {
    const absVoltage = Math.abs(voltage);

    if (absVoltage < 3) return 0;

    // Find the closest mapping points
    const voltages = Object.keys(this.voltageSpeedMap).map(Number).sort((a, b) => a - b);

    for (let i = 0; i < voltages.length - 1; i++) {
      if (absVoltage >= voltages[i] && absVoltage <= voltages[i + 1]) {
        // Linear interpolation between points
        const v1 = voltages[i];
        const v2 = voltages[i + 1];
        const s1 = this.voltageSpeedMap[v1];
        const s2 = this.voltageSpeedMap[v2];

        const speed = s1 + (s2 - s1) * (absVoltage - v1) / (v2 - v1);
        return speed;
      }
    }

    // If voltage is higher than max mapped, use max speed
    return this.voltageSpeedMap[voltages[voltages.length - 1]];
  }

  /**
   * Calculate voltage needed for a target speed
   */
  speedToVoltage(targetSpeed) {
    if (targetSpeed === 0) return 0;

    const voltages = Object.keys(this.voltageSpeedMap).map(Number).sort((a, b) => a - b);

    for (let i = 0; i < voltages.length - 1; i++) {
      const s1 = this.voltageSpeedMap[voltages[i]];
      const s2 = this.voltageSpeedMap[voltages[i + 1]];

      if (targetSpeed >= s1 && targetSpeed <= s2) {
        // Linear interpolation
        const v1 = voltages[i];
        const v2 = voltages[i + 1];
        const voltage = v1 + (v2 - v1) * (targetSpeed - s1) / (s2 - s1);
        return this.direction === 'forward' ? voltage : -voltage;
      }
    }

    // If speed is higher than max, use max voltage
    return this.direction === 'forward' ? voltages[voltages.length - 1] : -voltages[voltages.length - 1];
  }

  /**
   * Update train position based on current speed
   */
  updatePosition() {
    const now = Date.now();
    const deltaTime = (now - this.lastUpdateTime) / 1000; // seconds
    this.lastUpdateTime = now;

    // Convert speed from scale km/h to mm/s
    // Assuming N scale (1:160), and we're tracking in actual mm
    const speedMmPerSec = (this.currentSpeed * 1000 / 3600) / 160;

    // Update position
    const deltaPosition = speedMmPerSec * deltaTime;
    if (this.direction === 'forward') {
      this.positionInBlock += deltaPosition;
    } else {
      this.positionInBlock -= deltaPosition;
    }
  }

  /**
   * Place train on a block
   */
  placeOnBlock(blockId, position = 0) {
    this.currentBlockId = blockId;
    this.positionInBlock = position;
    this.lastUpdateTime = Date.now();
  }

  /**
   * Set voltage and update speed
   */
  setVoltage(voltage) {
    this.currentVoltage = voltage;

    // Update direction based on voltage polarity
    if (voltage > 0) {
      this.direction = 'forward';
    } else if (voltage < 0) {
      this.direction = 'backward';
    }

    this.currentSpeed = this.voltageToSpeed(voltage);
  }

  /**
   * Stop the train
   */
  stop() {
    this.setVoltage(0);
  }

  /**
   * Set lights only mode
   */
  lightsOnly() {
    this.setVoltage(this.direction === 'forward' ? 2.5 : -2.5);
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      name: this.name,
      length: this.length,
      minCurveRadius: this.minCurveRadius,
      voltageSpeedMap: this.voltageSpeedMap,
      currentBlockId: this.currentBlockId,
      currentVoltage: this.currentVoltage,
      currentSpeed: this.currentSpeed,
      direction: this.direction,
      routeId: this.routeId,
      destination: this.destination,
      positionInBlock: this.positionInBlock
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Train;
}
