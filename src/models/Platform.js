/**
 * Platform for passenger stops
 * Must be adjacent to a straight track
 */
class Platform {
  constructor(id, config = {}) {
    this.id = id;
    this.type = 'platform';

    // Physical properties
    this.length = config.length || 200; // in mm
    this.name = config.name || `Platform ${id}`;

    // Location
    this.blockId = config.blockId; // Must be a straight track block
    this.side = config.side || 'right'; // 'left' or 'right' relative to track direction

    // Grid position for UI
    this.gridX = config.gridX || 0;
    this.gridY = config.gridY || 0;
    this.orientation = config.orientation || 'horizontal'; // Must match block orientation

    // Status
    this.occupied = false;
    this.occupiedBy = null;
  }

  /**
   * Check if train can fit at this platform
   */
  canAcceptTrain(train) {
    if (this.occupied) return false;
    if (train.length > this.length) return false;
    return true;
  }

  /**
   * Mark platform as occupied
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

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      length: this.length,
      name: this.name,
      blockId: this.blockId,
      side: this.side,
      gridX: this.gridX,
      gridY: this.gridY,
      orientation: this.orientation,
      occupied: this.occupied,
      occupiedBy: this.occupiedBy
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Platform;
}
