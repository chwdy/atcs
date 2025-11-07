/**
 * Switch represents a track switch (turnout/point)
 * Has 3 connections: entry, straight, reverse
 *
 * Kato switch logic:
 * - Rail A: entry to straight (outer)
 * - Rail B: entry to reverse (outer)
 * - Rail C: middle rail
 * - When straight: C connects to B
 * - When reverse: C connects to A
 */
class Switch {
  constructor(id, config = {}) {
    this.id = id;
    this.type = 'switch';

    // Physical properties
    this.straightType = config.straightType || 'straight'; // 'straight'
    this.curveSize = config.curveSize || 0; // minimum curve radius in mm

    // Switch position
    this.position = 'straight'; // 'straight' or 'reverse'

    // Switch control mode
    this.mode = 'auto'; // 'auto', 'manual', 'planned', 'occupied'

    // Track status (same as block)
    this.status = 'black'; // 'green', 'yellow', 'black'
    this.voltage = 0;

    // Occupation
    this.occupied = false;
    this.occupiedBy = null;

    // Route planning
    this.locked = false;
    this.routeId = null;

    // Grid position
    this.gridX = config.gridX || 0;
    this.gridY = config.gridY || 0;
    this.orientation = config.orientation || 'east'; // 'north', 'south', 'east', 'west', 'ne', 'nw', 'se', 'sw'

    // Connections to blocks/other switches
    // entry -> (straight | reverse)
    this.connections = {
      entry: null,     // {type: 'block'|'switch', id: string, port: string}
      straight: null,
      reverse: null
    };

    // Interlocking group (for crossovers, etc.)
    this.interlockGroup = config.interlockGroup || null;
    this.interlockType = config.interlockType || null; // '2-way-crossover', '4-way-crossover', etc.
  }

  /**
   * Set switch position
   */
  setPosition(position) {
    if (this.mode === 'occupied') {
      console.warn(`Switch ${this.id} is occupied, cannot change position`);
      return false;
    }
    if (this.mode === 'planned' && !this.locked) {
      console.warn(`Switch ${this.id} is locked by route, cannot change position`);
      return false;
    }

    this.position = position;
    return true;
  }

  /**
   * Set switch mode
   */
  setMode(mode) {
    const validModes = ['auto', 'manual', 'planned', 'occupied'];
    if (validModes.includes(mode)) {
      this.mode = mode;
      return true;
    }
    return false;
  }

  /**
   * Set voltage (same as block)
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
   * Mark switch as occupied
   */
  occupy(trainId) {
    this.occupied = true;
    this.occupiedBy = trainId;
    this.mode = 'occupied';
  }

  /**
   * Clear occupation
   */
  clear() {
    this.occupied = false;
    this.occupiedBy = null;
    if (this.mode === 'occupied') {
      this.mode = this.locked ? 'planned' : 'auto';
    }
  }

  /**
   * Lock for route
   */
  lock(routeId, position) {
    this.locked = true;
    this.routeId = routeId;
    this.position = position;
    this.mode = 'planned';
  }

  /**
   * Unlock
   */
  unlock() {
    this.locked = false;
    this.routeId = null;
    if (this.mode === 'planned') {
      this.mode = 'auto';
    }
  }

  /**
   * Get the connection based on current position and entry direction
   */
  getExit(fromPort) {
    if (fromPort === 'entry') {
      return this.position === 'straight' ? this.connections.straight : this.connections.reverse;
    } else if (fromPort === 'straight') {
      return this.connections.entry;
    } else if (fromPort === 'reverse') {
      return this.connections.entry;
    }
    return null;
  }

  /**
   * Get required position to go from one port to another
   */
  getRequiredPosition(fromPort, toPort) {
    if ((fromPort === 'entry' && toPort === 'straight') ||
        (fromPort === 'straight' && toPort === 'entry')) {
      return 'straight';
    } else if ((fromPort === 'entry' && toPort === 'reverse') ||
               (fromPort === 'reverse' && toPort === 'entry')) {
      return 'reverse';
    }
    return null;
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      straightType: this.straightType,
      curveSize: this.curveSize,
      position: this.position,
      mode: this.mode,
      status: this.status,
      voltage: this.voltage,
      occupied: this.occupied,
      occupiedBy: this.occupiedBy,
      locked: this.locked,
      routeId: this.routeId,
      gridX: this.gridX,
      gridY: this.gridY,
      orientation: this.orientation,
      connections: this.connections,
      interlockGroup: this.interlockGroup,
      interlockType: this.interlockType
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Switch;
}
