/**
 * Block represents a section of track with uniform voltage control
 * Multiple physical tracks compose a block if they're not isolated
 */
class Block {
  constructor(id, config = {}) {
    this.id = id;
    this.type = 'block';

    // Physical properties
    this.length = config.length || 100; // in mm
    this.speedLimit = config.speedLimit || 100; // in scale km/h
    this.minCurveRadius = config.minCurveRadius || 0; // minimum curve radius in mm

    // Direction: 'bi-directional' or 'one-way'
    this.direction = config.direction || 'bi-directional';
    this.oneWayDirection = config.oneWayDirection || null; // 'forward' or 'backward'

    // Track status
    this.status = 'black'; // 'green' (active), 'yellow' (lights), 'black' (off)
    this.voltage = 0; // Current voltage being output (-12 to +12V typical)

    // Occupation
    this.occupied = false;
    this.occupiedBy = null; // Train ID if occupied

    // Route planning
    this.locked = false; // Locked by route planner
    this.routeId = null; // ID of route using this block

    // Grid position and orientation for UI
    this.gridX = config.gridX || 0;
    this.gridY = config.gridY || 0;
    this.orientation = config.orientation || 'horizontal'; // 'horizontal', 'vertical', 'diagonal-ne', 'diagonal-se'

    // Connections to other blocks/switches
    this.connections = {
      forward: null,  // {type: 'block'|'switch', id: string, port: string}
      backward: null
    };
  }

  /**
   * Set the voltage for this block
   * @param {number} voltage - Voltage to apply (-12 to +12)
   */
  setVoltage(voltage) {
    if (voltage === 0) {
      this.status = 'black';
      this.voltage = 0;
    } else if (Math.abs(voltage) < 3) {
      this.status = 'yellow';
      this.voltage = voltage;
    } else {
      this.status = 'green';
      this.voltage = voltage;
    }
  }

  /**
   * Mark block as occupied by a train
   */
  occupy(trainId) {
    this.occupied = true;
    this.occupiedBy = trainId;
  }

  /**
   * Clear occupation
   */
  clear() {
    this.occupied = false;
    this.occupiedBy = null;
  }

  /**
   * Lock block for route
   */
  lock(routeId) {
    this.locked = true;
    this.routeId = routeId;
  }

  /**
   * Unlock block
   */
  unlock() {
    this.locked = false;
    this.routeId = null;
  }

  /**
   * Check if train can use this block
   */
  canAccept(train) {
    if (this.occupied) return false;
    if (this.locked && this.routeId !== train.routeId) return false;
    if (train.minCurveRadius && this.minCurveRadius < train.minCurveRadius) return false;
    return true;
  }

  /**
   * Get the opposite end connection
   */
  getOppositeConnection(fromDirection) {
    return fromDirection === 'forward' ? this.connections.backward : this.connections.forward;
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      length: this.length,
      speedLimit: this.speedLimit,
      minCurveRadius: this.minCurveRadius,
      direction: this.direction,
      oneWayDirection: this.oneWayDirection,
      status: this.status,
      voltage: this.voltage,
      occupied: this.occupied,
      occupiedBy: this.occupiedBy,
      locked: this.locked,
      routeId: this.routeId,
      gridX: this.gridX,
      gridY: this.gridY,
      orientation: this.orientation,
      connections: this.connections
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Block;
}
