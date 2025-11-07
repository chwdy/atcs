/**
 * Train Driver
 * Controls train speed and voltage based on signals, speed limits, and route
 */
class TrainDriver {
  constructor(layout, hardware) {
    this.layout = layout;
    this.hardware = hardware;

    // Driver settings
    this.updateInterval = 100; // ms
    this.accelerationRate = 5; // speed units per second
    this.brakingRate = 10; // speed units per second (faster braking)

    // Active train controls
    this.trainControls = new Map(); // trainId -> control state

    this.running = false;
    this.intervalId = null;
  }

  /**
   * Start the train driver control loop
   */
  start() {
    if (this.running) return;

    this.running = true;
    this.intervalId = setInterval(() => {
      this.update();
    }, this.updateInterval);

    console.log('Train driver started');
  }

  /**
   * Stop the train driver
   */
  stop() {
    if (!this.running) return;

    this.running = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }

    console.log('Train driver stopped');
  }

  /**
   * Add a train to automatic control
   */
  addTrain(trainId, mode = 'automatic') {
    const train = this.layout.getTrain(trainId);
    if (!train) {
      console.error('Train not found:', trainId);
      return false;
    }

    this.trainControls.set(trainId, {
      mode, // 'automatic', 'manual'
      targetSpeed: 0,
      currentSpeed: 0,
      maxSpeed: 100,
      signalAhead: null,
      distanceToSignal: Infinity
    });

    return true;
  }

  /**
   * Remove train from automatic control
   */
  removeTrain(trainId) {
    this.trainControls.delete(trainId);
  }

  /**
   * Set train mode
   */
  setTrainMode(trainId, mode) {
    const control = this.trainControls.get(trainId);
    if (control) {
      control.mode = mode;
    }
  }

  /**
   * Main update loop
   */
  update() {
    const deltaTime = this.updateInterval / 1000; // seconds

    for (const [trainId, control] of this.trainControls) {
      const train = this.layout.getTrain(trainId);
      if (!train || !train.currentBlockId) continue;

      if (control.mode === 'automatic') {
        this.updateAutomatic(train, control, deltaTime);
      } else if (control.mode === 'manual') {
        this.updateManual(train, control, deltaTime);
      }

      // Apply voltage to hardware
      this.applyTrainVoltage(train);
    }
  }

  /**
   * Update train in automatic mode
   */
  updateAutomatic(train, control, deltaTime) {
    // Get current block
    const block = this.layout.getBlock(train.currentBlockId);
    if (!block) return;

    // Find signal ahead
    const signalAhead = this.findSignalAhead(train);

    // Calculate target speed based on:
    // 1. Signal aspect
    // 2. Block speed limit
    // 3. Train max speed

    let targetSpeed = control.maxSpeed;

    // Apply block speed limit
    if (block.speedLimit < targetSpeed) {
      targetSpeed = block.speedLimit;
    }

    // Apply signal speed limit
    if (signalAhead) {
      const signalSpeedLimit = signalAhead.getSpeedLimit();
      const signalSpeed = (signalSpeedLimit / 100) * control.maxSpeed;

      if (signalSpeed < targetSpeed) {
        targetSpeed = signalSpeed;
      }

      // If signal is red and close, brake harder
      if (signalAhead.aspect === 'red') {
        const distanceToSignal = this.calculateDistanceToSignal(train, signalAhead);
        if (distanceToSignal < 200) { // 200mm
          targetSpeed = 0;
        }
      }
    }

    // Smooth acceleration/braking
    control.targetSpeed = targetSpeed;

    if (control.currentSpeed < control.targetSpeed) {
      // Accelerate
      control.currentSpeed += this.accelerationRate * deltaTime;
      if (control.currentSpeed > control.targetSpeed) {
        control.currentSpeed = control.targetSpeed;
      }
    } else if (control.currentSpeed > control.targetSpeed) {
      // Brake
      control.currentSpeed -= this.brakingRate * deltaTime;
      if (control.currentSpeed < control.targetSpeed) {
        control.currentSpeed = control.targetSpeed;
      }
    }

    // Update train
    train.currentSpeed = control.currentSpeed;
  }

  /**
   * Update train in manual mode
   */
  updateManual(train, control, deltaTime) {
    // Manual mode: directly use target speed
    train.currentSpeed = control.targetSpeed;
  }

  /**
   * Find the next signal ahead of train
   */
  findSignalAhead(train) {
    const block = this.layout.getBlock(train.currentBlockId);
    if (!block) return null;

    // Find signal in the direction of travel
    for (const signal of this.layout.signals.values()) {
      if (signal.blockId === train.currentBlockId) {
        // Check if signal is in the right direction
        if (train.direction === 'forward' && signal.position === 'forward') {
          return signal;
        } else if (train.direction === 'backward' && signal.position === 'backward') {
          return signal;
        }
      }
    }

    return null;
  }

  /**
   * Calculate distance to signal
   */
  calculateDistanceToSignal(train, signal) {
    const block = this.layout.getBlock(train.currentBlockId);
    if (!block) return Infinity;

    if (train.direction === 'forward') {
      return block.length - train.positionInBlock;
    } else {
      return train.positionInBlock;
    }
  }

  /**
   * Apply train voltage to hardware
   */
  applyTrainVoltage(train) {
    if (!train.currentBlockId) return;

    const block = this.layout.getBlock(train.currentBlockId);
    if (!block) return;

    // Calculate voltage from speed
    const voltage = train.speedToVoltage(train.currentSpeed);

    // Set train voltage
    train.setVoltage(voltage);

    // Set block voltage
    block.setVoltage(voltage);

    // Apply to hardware
    if (this.hardware) {
      this.hardware.setVoltage(block.id, voltage);
    }

    // Synchronize with connected blocks
    this.layout.synchronizeVoltage(block.id);
  }

  /**
   * Set manual target speed for train
   */
  setTrainSpeed(trainId, speed) {
    const control = this.trainControls.get(trainId);
    if (control) {
      control.targetSpeed = speed;
    }
  }

  /**
   * Stop train
   */
  stopTrain(trainId) {
    const control = this.trainControls.get(trainId);
    if (control) {
      control.targetSpeed = 0;
    }

    const train = this.layout.getTrain(trainId);
    if (train) {
      train.stop();
      this.applyTrainVoltage(train);
    }
  }

  /**
   * Emergency stop all trains
   */
  emergencyStopAll() {
    console.log('EMERGENCY STOP ALL TRAINS');

    for (const [trainId, control] of this.trainControls) {
      control.targetSpeed = 0;
      control.currentSpeed = 0;

      const train = this.layout.getTrain(trainId);
      if (train) {
        train.stop();
      }
    }

    // Set all blocks to zero voltage
    for (const block of this.layout.blocks.values()) {
      block.setVoltage(0);
    }

    if (this.hardware) {
      this.hardware.emergencyStop();
    }
  }

  /**
   * Get train control status
   */
  getTrainStatus(trainId) {
    const control = this.trainControls.get(trainId);
    const train = this.layout.getTrain(trainId);

    if (!control || !train) return null;

    return {
      trainId,
      mode: control.mode,
      currentSpeed: control.currentSpeed,
      targetSpeed: control.targetSpeed,
      maxSpeed: control.maxSpeed,
      currentVoltage: train.currentVoltage,
      currentBlock: train.currentBlockId,
      position: train.positionInBlock
    };
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = TrainDriver;
}
