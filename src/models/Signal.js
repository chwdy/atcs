/**
 * Signal for train control
 * Placed at block boundaries to control train speed based on block occupancy ahead
 */
class Signal {
  constructor(id, config = {}) {
    this.id = id;
    this.type = 'signal';

    // Signal state
    this.aspect = 'red'; // 'green' (max speed), 'yellow' (reduced), 'red' (stop)

    // Location
    this.blockId = config.blockId; // Block this signal belongs to
    this.position = config.position || 'forward'; // 'forward' or 'backward' end of block
    this.direction = config.direction || 'forward'; // Direction trains approach from

    // Grid position for UI
    this.gridX = config.gridX || 0;
    this.gridY = config.gridY || 0;
    this.facing = config.facing || 'east'; // Which way the signal faces: 'north', 'south', 'east', 'west', etc.

    // Control
    this.enabled = true;
    this.blocksAhead = []; // Array of block IDs ahead of this signal
  }

  /**
   * Update signal aspect based on blocks ahead
   * Green: 3+ blocks clear or max speed
   * Yellow: 2 blocks clear, reduced speed
   * Red: 1 block or less, stop
   */
  updateAspect(layoutState) {
    if (!this.enabled) {
      this.aspect = 'red';
      return;
    }

    // Count clear blocks ahead
    let clearBlocks = 0;
    for (const blockId of this.blocksAhead) {
      const block = layoutState.getBlock(blockId);
      if (block && !block.occupied) {
        clearBlocks++;
      } else {
        break; // Stop counting at first occupied block
      }
    }

    if (clearBlocks >= 3) {
      this.aspect = 'green';
    } else if (clearBlocks === 2) {
      this.aspect = 'yellow';
    } else {
      this.aspect = 'red';
    }
  }

  /**
   * Get speed limit for this signal aspect
   * @returns {number} Speed limit as percentage (0-100)
   */
  getSpeedLimit() {
    switch (this.aspect) {
      case 'green':
        return 100;
      case 'yellow':
        return 40;
      case 'red':
        return 0;
      default:
        return 0;
    }
  }

  /**
   * Manually set signal aspect (for testing)
   */
  setAspect(aspect) {
    const validAspects = ['green', 'yellow', 'red'];
    if (validAspects.includes(aspect)) {
      this.aspect = aspect;
      return true;
    }
    return false;
  }

  toJSON() {
    return {
      id: this.id,
      type: this.type,
      aspect: this.aspect,
      blockId: this.blockId,
      position: this.position,
      direction: this.direction,
      gridX: this.gridX,
      gridY: this.gridY,
      facing: this.facing,
      enabled: this.enabled,
      blocksAhead: this.blocksAhead
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Signal;
}
