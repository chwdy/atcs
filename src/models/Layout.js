/**
 * Layout manages the entire track network
 * Handles blocks, switches, signals, platforms, and their connections
 */
class Layout {
  constructor(config = {}) {
    this.gridWidth = config.gridWidth || 50;
    this.gridHeight = config.gridHeight || 50;
    this.cellSize = config.cellSize || 40; // pixels per grid cell

    // Component storage
    this.blocks = new Map();
    this.switches = new Map();
    this.signals = new Map();
    this.platforms = new Map();
    this.trains = new Map();

    // Grid representation (for fast lookup)
    this.grid = Array(this.gridHeight).fill(null).map(() => Array(this.gridWidth).fill(null));

    // Interlocking groups
    this.interlockGroups = new Map();

    // Active routes
    this.routes = new Map();
  }

  /**
   * Add a block to the layout
   */
  addBlock(block) {
    this.blocks.set(block.id, block);
    this.setGridCell(block.gridX, block.gridY, { type: 'block', id: block.id });
    return block;
  }

  /**
   * Add a switch to the layout
   */
  addSwitch(switchObj) {
    this.switches.set(switchObj.id, switchObj);
    this.setGridCell(switchObj.gridX, switchObj.gridY, { type: 'switch', id: switchObj.id });

    // Register interlock group if specified
    if (switchObj.interlockGroup) {
      if (!this.interlockGroups.has(switchObj.interlockGroup)) {
        this.interlockGroups.set(switchObj.interlockGroup, []);
      }
      this.interlockGroups.get(switchObj.interlockGroup).push(switchObj.id);
    }

    return switchObj;
  }

  /**
   * Add a signal to the layout
   */
  addSignal(signal) {
    this.signals.set(signal.id, signal);
    this.setGridCell(signal.gridX, signal.gridY, { type: 'signal', id: signal.id });
    return signal;
  }

  /**
   * Add a platform to the layout
   */
  addPlatform(platform) {
    this.platforms.set(platform.id, platform);
    this.setGridCell(platform.gridX, platform.gridY, { type: 'platform', id: platform.id });
    return platform;
  }

  /**
   * Add a train to the layout
   */
  addTrain(train) {
    this.trains.set(train.id, train);
    return train;
  }

  /**
   * Get block by ID
   */
  getBlock(id) {
    return this.blocks.get(id);
  }

  /**
   * Get switch by ID
   */
  getSwitch(id) {
    return this.switches.get(id);
  }

  /**
   * Get signal by ID
   */
  getSignal(id) {
    return this.signals.get(id);
  }

  /**
   * Get platform by ID
   */
  getPlatform(id) {
    return this.platforms.get(id);
  }

  /**
   * Get train by ID
   */
  getTrain(id) {
    return this.trains.get(id);
  }

  /**
   * Set grid cell
   */
  setGridCell(x, y, value) {
    if (x >= 0 && x < this.gridWidth && y >= 0 && y < this.gridHeight) {
      this.grid[y][x] = value;
    }
  }

  /**
   * Get grid cell
   */
  getGridCell(x, y) {
    if (x >= 0 && x < this.gridWidth && y >= 0 && y < this.gridHeight) {
      return this.grid[y][x];
    }
    return null;
  }

  /**
   * Get component at grid position
   */
  getComponentAt(x, y) {
    const cell = this.getGridCell(x, y);
    if (!cell) return null;

    switch (cell.type) {
      case 'block':
        return this.getBlock(cell.id);
      case 'switch':
        return this.getSwitch(cell.id);
      case 'signal':
        return this.getSignal(cell.id);
      case 'platform':
        return this.getPlatform(cell.id);
      default:
        return null;
    }
  }

  /**
   * Connect two components
   */
  connect(component1, port1, component2, port2) {
    // Set connection on component1
    if (component1.type === 'block') {
      component1.connections[port1] = { type: component2.type, id: component2.id, port: port2 };
    } else if (component1.type === 'switch') {
      component1.connections[port1] = { type: component2.type, id: component2.id, port: port2 };
    }

    // Set connection on component2
    if (component2.type === 'block') {
      component2.connections[port2] = { type: component1.type, id: component1.id, port: port1 };
    } else if (component2.type === 'switch') {
      component2.connections[port2] = { type: component1.type, id: component1.id, port: port1 };
    }
  }

  /**
   * Get next component in path from current component
   */
  getNextComponent(component, fromPort) {
    let connection = null;

    if (component.type === 'block') {
      connection = component.getOppositeConnection(fromPort);
    } else if (component.type === 'switch') {
      connection = component.getExit(fromPort);
    }

    if (!connection) return null;

    let nextComponent = null;
    if (connection.type === 'block') {
      nextComponent = this.getBlock(connection.id);
    } else if (connection.type === 'switch') {
      nextComponent = this.getSwitch(connection.id);
    }

    return { component: nextComponent, port: connection.port };
  }

  /**
   * Apply interlocking rules when a switch changes
   */
  applyInterlocking(switchId) {
    const switchObj = this.getSwitch(switchId);
    if (!switchObj || !switchObj.interlockGroup) return;

    const groupSwitches = this.interlockGroups.get(switchObj.interlockGroup);
    if (!groupSwitches) return;

    // Apply interlocking based on type
    switch (switchObj.interlockType) {
      case '2-way-crossover':
        // Both switches should be in same position
        for (const otherId of groupSwitches) {
          if (otherId !== switchId) {
            const other = this.getSwitch(otherId);
            if (other && other.mode === 'auto') {
              other.setPosition(switchObj.position);
            }
          }
        }
        break;

      case '4-way-crossover':
        // All four switches should coordinate
        // Opposite switches should be in same position
        for (const otherId of groupSwitches) {
          if (otherId !== switchId) {
            const other = this.getSwitch(otherId);
            if (other && other.mode === 'auto') {
              other.setPosition(switchObj.position);
            }
          }
        }
        break;
    }
  }

  /**
   * Update all signals based on current occupation
   */
  updateSignals() {
    for (const signal of this.signals.values()) {
      signal.updateAspect(this);
    }
  }

  /**
   * Update train positions and handle occupation detection
   */
  updateTrains(deltaTime) {
    for (const train of this.trains.values()) {
      if (train.currentBlockId) {
        const block = this.getBlock(train.currentBlockId);
        if (block) {
          // Update train position
          train.updatePosition();

          // Check if train has left the block
          if (train.positionInBlock < 0 || train.positionInBlock > block.length) {
            // Train has moved to next/previous block
            // This would be handled by the train controller
          }
        }
      }
    }
  }

  /**
   * Synchronize voltage between connected blocks
   * When a block is active, neighboring blocks should match voltage for smooth operation
   */
  synchronizeVoltage(blockId) {
    const block = this.getBlock(blockId);
    if (!block || block.status !== 'green') return;

    // Get connected blocks
    const connections = [block.connections.forward, block.connections.backward];

    for (const conn of connections) {
      if (conn && conn.type === 'block') {
        const neighborBlock = this.getBlock(conn.id);
        if (neighborBlock && neighborBlock.status === 'green') {
          // Sync voltage
          neighborBlock.setVoltage(block.voltage);
        }
      }
    }
  }

  /**
   * Export layout to JSON
   */
  toJSON() {
    return {
      gridWidth: this.gridWidth,
      gridHeight: this.gridHeight,
      cellSize: this.cellSize,
      blocks: Array.from(this.blocks.values()).map(b => b.toJSON()),
      switches: Array.from(this.switches.values()).map(s => s.toJSON()),
      signals: Array.from(this.signals.values()).map(s => s.toJSON()),
      platforms: Array.from(this.platforms.values()).map(p => p.toJSON()),
      trains: Array.from(this.trains.values()).map(t => t.toJSON()),
      interlockGroups: Array.from(this.interlockGroups.entries())
    };
  }

  /**
   * Load layout from JSON
   */
  static fromJSON(data, Block, Switch, Signal, Platform, Train) {
    const layout = new Layout({
      gridWidth: data.gridWidth,
      gridHeight: data.gridHeight,
      cellSize: data.cellSize
    });

    // Load blocks
    for (const blockData of data.blocks || []) {
      const block = new Block(blockData.id, blockData);
      Object.assign(block, blockData);
      layout.addBlock(block);
    }

    // Load switches
    for (const switchData of data.switches || []) {
      const switchObj = new Switch(switchData.id, switchData);
      Object.assign(switchObj, switchData);
      layout.addSwitch(switchObj);
    }

    // Load signals
    for (const signalData of data.signals || []) {
      const signal = new Signal(signalData.id, signalData);
      Object.assign(signal, signalData);
      layout.addSignal(signal);
    }

    // Load platforms
    for (const platformData of data.platforms || []) {
      const platform = new Platform(platformData.id, platformData);
      Object.assign(platform, platformData);
      layout.addPlatform(platform);
    }

    // Load trains
    for (const trainData of data.trains || []) {
      const train = new Train(trainData.id, trainData);
      Object.assign(train, trainData);
      layout.addTrain(train);
    }

    // Restore interlock groups
    if (data.interlockGroups) {
      layout.interlockGroups = new Map(data.interlockGroups);
    }

    return layout;
  }

  /**
   * Remove component from layout
   */
  removeComponent(type, id) {
    let component = null;

    switch (type) {
      case 'block':
        component = this.blocks.get(id);
        this.blocks.delete(id);
        break;
      case 'switch':
        component = this.switches.get(id);
        this.switches.delete(id);
        break;
      case 'signal':
        component = this.signals.get(id);
        this.signals.delete(id);
        break;
      case 'platform':
        component = this.platforms.get(id);
        this.platforms.delete(id);
        break;
      case 'train':
        component = this.trains.get(id);
        this.trains.delete(id);
        break;
    }

    // Clear grid cell
    if (component && component.gridX !== undefined && component.gridY !== undefined) {
      this.setGridCell(component.gridX, component.gridY, null);
    }

    return component;
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = Layout;
}
