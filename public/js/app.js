/**
 * Main Application Controller
 * Ties together all components of the ATCS system
 */
class ATCSApp {
  constructor() {
    // Core components
    this.layout = new Layout({ gridWidth: 100, gridHeight: 100, cellSize: 40 });
    this.hardware = null;
    this.routePlanner = new RoutePlanner(this.layout);
    this.trainDriver = null;

    // UI components
    this.canvas = document.getElementById('layout-canvas');
    this.renderer = new LayoutRenderer(this.canvas, this.layout);
    this.editor = new LayoutEditor(this.canvas, this.layout, this.renderer);

    // State
    this.currentTrain = null;
    this.currentRoute = null;
    this.updateInterval = null;

    // Initialize
    this.init();
  }

  /**
   * Initialize application
   */
  init() {
    this.setupEventListeners();
    this.setupHardware();
    this.createSampleLayout();
    this.startUpdateLoop();

    this.setStatus('ATCS System Ready');
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Mode buttons
    document.querySelectorAll('.btn-mode[data-mode]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.btn-mode[data-mode]').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        this.editor.setMode(e.target.dataset.mode);
      });
    });

    // Emergency stop
    document.getElementById('emergency-stop').addEventListener('click', () => {
      this.emergencyStop();
    });

    // Hardware controls
    document.getElementById('connect-hardware').addEventListener('click', () => {
      this.connectHardware();
    });

    document.getElementById('disconnect-hardware').addEventListener('click', () => {
      this.disconnectHardware();
    });

    // Route planning
    document.getElementById('plan-route').addEventListener('click', () => {
      this.planRoute();
    });

    document.getElementById('clear-route').addEventListener('click', () => {
      this.clearRoute();
    });

    // Train control
    document.getElementById('control-train').addEventListener('change', (e) => {
      this.selectTrain(e.target.value);
    });

    document.getElementById('train-speed-slider').addEventListener('input', (e) => {
      this.setTrainSpeed(e.target.value);
      document.getElementById('speed-value').textContent = e.target.value;
    });

    document.getElementById('stop-train').addEventListener('click', () => {
      this.stopCurrentTrain();
    });

    document.getElementById('mode-auto').addEventListener('click', () => {
      this.setTrainMode('automatic');
    });

    document.getElementById('mode-manual').addEventListener('click', () => {
      this.setTrainMode('manual');
    });

    // Canvas controls
    document.getElementById('zoom-in').addEventListener('click', () => {
      this.renderer.setZoom(this.renderer.zoom * 1.2);
      this.updateZoomDisplay();
    });

    document.getElementById('zoom-out').addEventListener('click', () => {
      this.renderer.setZoom(this.renderer.zoom * 0.8);
      this.updateZoomDisplay();
    });

    document.getElementById('reset-view').addEventListener('click', () => {
      this.renderer.resetView();
      this.updateZoomDisplay();
    });

    // Layout actions
    document.getElementById('save-layout').addEventListener('click', () => {
      this.saveLayout();
    });

    document.getElementById('load-layout').addEventListener('click', () => {
      this.loadLayout();
    });

    document.getElementById('new-layout').addEventListener('click', () => {
      this.newLayout();
    });

    // Custom events from editor
    document.addEventListener('componentAdded', (e) => {
      this.updateComponentLists();
    });

    document.addEventListener('componentDeleted', (e) => {
      this.updateComponentLists();
    });

    document.addEventListener('componentSelected', (e) => {
      this.onComponentSelected(e.detail.component);
    });

    document.addEventListener('statusMessage', (e) => {
      this.setStatus(e.detail.message);
    });
  }

  /**
   * Setup hardware interface
   */
  setupHardware() {
    const type = document.getElementById('hardware-type').value;
    this.hardware = new HardwareInterface({ type });
    this.trainDriver = new TrainDriver(this.layout, this.hardware);
  }

  /**
   * Connect to hardware
   */
  async connectHardware() {
    try {
      this.setStatus('Connecting to hardware...');
      await this.hardware.connect();

      document.getElementById('hardware-light').classList.add('connected');
      document.getElementById('hardware-status').innerHTML = `
        <span class="indicator-light connected"></span>
        <span>Hardware: Connected (${this.hardware.type})</span>
      `;

      this.setStatus('Hardware connected');
    } catch (error) {
      this.setStatus('Hardware connection failed: ' + error.message);
      console.error('Hardware connection error:', error);
    }
  }

  /**
   * Disconnect from hardware
   */
  async disconnectHardware() {
    if (this.hardware) {
      await this.hardware.disconnect();

      document.getElementById('hardware-light').classList.remove('connected');
      document.getElementById('hardware-status').innerHTML = `
        <span class="indicator-light"></span>
        <span>Hardware: Disconnected</span>
      `;

      this.setStatus('Hardware disconnected');
    }
  }

  /**
   * Create sample layout for testing
   */
  createSampleLayout() {
    // Create a simple oval layout
    const blocks = [];

    // Horizontal blocks
    for (let i = 0; i < 5; i++) {
      const block = new Block(`block${i}`, {
        gridX: 10 + i * 2,
        gridY: 10,
        orientation: 'horizontal',
        length: 200,
        speedLimit: 80
      });
      blocks.push(block);
      this.layout.addBlock(block);
    }

    // Right curve
    const block5 = new Block('block5', {
      gridX: 20,
      gridY: 11,
      orientation: 'diagonal-se',
      length: 150,
      speedLimit: 60
    });
    blocks.push(block5);
    this.layout.addBlock(block5);

    // Vertical blocks (right side)
    for (let i = 0; i < 3; i++) {
      const block = new Block(`block${6 + i}`, {
        gridX: 21,
        gridY: 12 + i * 2,
        orientation: 'vertical',
        length: 200,
        speedLimit: 80
      });
      blocks.push(block);
      this.layout.addBlock(block);
    }

    // Bottom curve
    const block9 = new Block('block9', {
      gridX: 20,
      gridY: 18,
      orientation: 'diagonal-ne',
      length: 150,
      speedLimit: 60
    });
    blocks.push(block9);
    this.layout.addBlock(block9);

    // Horizontal blocks (bottom)
    for (let i = 0; i < 5; i++) {
      const block = new Block(`block${10 + i}`, {
        gridX: 18 - i * 2,
        gridY: 19,
        orientation: 'horizontal',
        length: 200,
        speedLimit: 80
      });
      blocks.push(block);
      this.layout.addBlock(block);
    }

    // Left curve (bottom)
    const block15 = new Block('block15', {
      gridX: 8,
      gridY: 18,
      orientation: 'diagonal-se',
      length: 150,
      speedLimit: 60
    });
    blocks.push(block15);
    this.layout.addBlock(block15);

    // Vertical blocks (left side)
    for (let i = 0; i < 3; i++) {
      const block = new Block(`block${16 + i}`, {
        gridX: 7,
        gridY: 16 - i * 2,
        orientation: 'vertical',
        length: 200,
        speedLimit: 80
      });
      blocks.push(block);
      this.layout.addBlock(block);
    }

    // Top curve (left)
    const block19 = new Block('block19', {
      gridX: 8,
      gridY: 11,
      orientation: 'diagonal-ne',
      length: 150,
      speedLimit: 60
    });
    blocks.push(block19);
    this.layout.addBlock(block19);

    // Connect blocks in sequence
    for (let i = 0; i < blocks.length - 1; i++) {
      this.layout.connect(blocks[i], 'forward', blocks[i + 1], 'backward');
    }
    // Close the loop
    this.layout.connect(blocks[blocks.length - 1], 'forward', blocks[0], 'backward');

    // Add some signals
    const signal1 = new Signal('signal1', {
      gridX: 10,
      gridY: 10,
      blockId: 'block0',
      facing: 'west',
      position: 'forward'
    });
    signal1.blocksAhead = ['block1', 'block2', 'block3'];
    this.layout.addSignal(signal1);

    const signal2 = new Signal('signal2', {
      gridX: 21,
      gridY: 14,
      blockId: 'block7',
      facing: 'north',
      position: 'forward'
    });
    signal2.blocksAhead = ['block8', 'block9', 'block10'];
    this.layout.addSignal(signal2);

    // Add a platform
    const platform1 = new Platform('platform1', {
      gridX: 14,
      gridY: 10,
      blockId: 'block2',
      orientation: 'horizontal',
      side: 'right',
      name: 'Station A',
      length: 200
    });
    this.layout.addPlatform(platform1);

    // Add a train
    const train1 = new Train('T1', {
      name: 'Express 1',
      length: 150,
      minCurveRadius: 150
    });
    train1.placeOnBlock('block0', 100);
    this.layout.addTrain(train1);

    // Update counters
    this.editor.blockCounter = 20;
    this.editor.signalCounter = 3;
    this.editor.platformCounter = 2;

    this.updateComponentLists();
    this.renderer.render();
  }

  /**
   * Update component lists in sidebar
   */
  updateComponentLists() {
    // Update blocks list
    const blocksList = document.getElementById('blocks-list');
    blocksList.innerHTML = '';
    if (this.layout.blocks.size === 0) {
      blocksList.innerHTML = '<p class="empty-message">No blocks added</p>';
    } else {
      for (const block of this.layout.blocks.values()) {
        const item = document.createElement('div');
        item.className = 'component-item';
        item.innerHTML = `
          <div class="component-name">${block.id}</div>
          <div class="component-status">Status: ${block.status} | ${block.length}mm</div>
        `;
        item.addEventListener('click', () => {
          this.editor.selectComponent(block);
        });
        blocksList.appendChild(item);
      }
    }

    // Update switches list
    const switchesList = document.getElementById('switches-list');
    switchesList.innerHTML = '';
    if (this.layout.switches.size === 0) {
      switchesList.innerHTML = '<p class="empty-message">No switches added</p>';
    } else {
      for (const switchObj of this.layout.switches.values()) {
        const item = document.createElement('div');
        item.className = 'component-item';
        item.innerHTML = `
          <div class="component-name">${switchObj.id}</div>
          <div class="component-status">Position: ${switchObj.position} | Mode: ${switchObj.mode}</div>
        `;
        item.addEventListener('click', () => {
          this.editor.selectComponent(switchObj);
        });
        switchesList.appendChild(item);
      }
    }

    // Update signals list
    const signalsList = document.getElementById('signals-list');
    signalsList.innerHTML = '';
    if (this.layout.signals.size === 0) {
      signalsList.innerHTML = '<p class="empty-message">No signals added</p>';
    } else {
      for (const signal of this.layout.signals.values()) {
        const item = document.createElement('div');
        item.className = 'component-item';
        item.innerHTML = `
          <div class="component-name">${signal.id}</div>
          <div class="component-status">Aspect: ${signal.aspect}</div>
        `;
        item.addEventListener('click', () => {
          this.editor.selectComponent(signal);
        });
        signalsList.appendChild(item);
      }
    }

    // Update platforms list
    const platformsList = document.getElementById('platforms-list');
    platformsList.innerHTML = '';
    if (this.layout.platforms.size === 0) {
      platformsList.innerHTML = '<p class="empty-message">No platforms added</p>';
    } else {
      for (const platform of this.layout.platforms.values()) {
        const item = document.createElement('div');
        item.className = 'component-item';
        item.innerHTML = `
          <div class="component-name">${platform.name}</div>
          <div class="component-status">${platform.length}mm</div>
        `;
        item.addEventListener('click', () => {
          this.editor.selectComponent(platform);
        });
        platformsList.appendChild(item);
      }
    }

    // Update trains list and dropdowns
    const trainsList = document.getElementById('trains-list');
    const routeTrainSelect = document.getElementById('route-train');
    const controlTrainSelect = document.getElementById('control-train');

    trainsList.innerHTML = '';
    routeTrainSelect.innerHTML = '<option value="">Select...</option>';
    controlTrainSelect.innerHTML = '<option value="">Select...</option>';

    if (this.layout.trains.size === 0) {
      trainsList.innerHTML = '<p class="empty-message">No trains added</p>';
    } else {
      for (const train of this.layout.trains.values()) {
        const item = document.createElement('div');
        item.className = 'component-item';
        item.innerHTML = `
          <div class="component-name">${train.name}</div>
          <div class="component-status">Block: ${train.currentBlockId || 'None'} | Speed: ${train.currentSpeed.toFixed(0)} km/h</div>
        `;
        trainsList.appendChild(item);

        routeTrainSelect.innerHTML += `<option value="${train.id}">${train.name}</option>`;
        controlTrainSelect.innerHTML += `<option value="${train.id}">${train.name}</option>`;
      }
    }

    // Update route dropdowns
    const routeStartSelect = document.getElementById('route-start');
    const routeDestSelect = document.getElementById('route-destination');

    routeStartSelect.innerHTML = '<option value="">Select...</option>';
    routeDestSelect.innerHTML = '<option value="">Select...</option>';

    for (const block of this.layout.blocks.values()) {
      routeStartSelect.innerHTML += `<option value="${block.id}">Block: ${block.id}</option>`;
      routeDestSelect.innerHTML += `<option value="${block.id}">Block: ${block.id}</option>`;
    }

    for (const platform of this.layout.platforms.values()) {
      routeDestSelect.innerHTML += `<option value="${platform.id}">Platform: ${platform.name}</option>`;
    }
  }

  /**
   * Plan route
   */
  planRoute() {
    const startId = document.getElementById('route-start').value;
    const destId = document.getElementById('route-destination').value;
    const trainId = document.getElementById('route-train').value;

    if (!startId || !destId) {
      this.setStatus('Please select start and destination');
      return;
    }

    const train = trainId ? this.layout.getTrain(trainId) : null;

    // Determine destination type
    let destType = 'block';
    if (this.layout.getPlatform(destId)) {
      destType = 'platform';
    } else if (this.layout.getSignal(destId)) {
      destType = 'signal';
    }

    this.setStatus('Planning route...');

    const route = this.routePlanner.findRoute(startId, 'forward', destId, destType, train);

    if (route) {
      const success = this.routePlanner.establishRoute(route);
      if (success) {
        this.currentRoute = route;
        this.setStatus(`Route established: ${route.path.length} blocks`);
      } else {
        this.setStatus('Failed to establish route');
      }
    } else {
      this.setStatus('No route found');
    }

    this.renderer.render();
  }

  /**
   * Clear current route
   */
  clearRoute() {
    if (this.currentRoute) {
      this.routePlanner.releaseRoute(this.currentRoute.id);
      this.currentRoute = null;
      this.setStatus('Route cleared');
      this.renderer.render();
    }
  }

  /**
   * Select train for control
   */
  selectTrain(trainId) {
    if (!trainId) {
      this.currentTrain = null;
      return;
    }

    this.currentTrain = this.layout.getTrain(trainId);

    if (this.currentTrain) {
      // Add to train driver if not already controlled
      if (!this.trainDriver.trainControls.has(trainId)) {
        this.trainDriver.addTrain(trainId, 'manual');
      }

      this.updateTrainInfo();
    }
  }

  /**
   * Set train speed
   */
  setTrainSpeed(speed) {
    if (this.currentTrain && this.trainDriver) {
      this.trainDriver.setTrainSpeed(this.currentTrain.id, parseInt(speed));
    }
  }

  /**
   * Stop current train
   */
  stopCurrentTrain() {
    if (this.currentTrain && this.trainDriver) {
      this.trainDriver.stopTrain(this.currentTrain.id);
      document.getElementById('train-speed-slider').value = 0;
      document.getElementById('speed-value').textContent = '0';
    }
  }

  /**
   * Set train mode
   */
  setTrainMode(mode) {
    if (this.currentTrain && this.trainDriver) {
      this.trainDriver.setTrainMode(this.currentTrain.id, mode);
      this.setStatus(`Train ${this.currentTrain.name} set to ${mode} mode`);

      // Update button states
      document.getElementById('mode-auto').classList.toggle('active', mode === 'automatic');
      document.getElementById('mode-manual').classList.toggle('active', mode === 'manual');
    }
  }

  /**
   * Update train info display
   */
  updateTrainInfo() {
    if (this.currentTrain) {
      document.getElementById('train-speed').textContent = this.currentTrain.currentSpeed.toFixed(1);
      document.getElementById('train-voltage').textContent = this.currentTrain.currentVoltage.toFixed(2);
      document.getElementById('train-block').textContent = this.currentTrain.currentBlockId || '-';
    }
  }

  /**
   * Emergency stop
   */
  emergencyStop() {
    this.setStatus('EMERGENCY STOP ACTIVATED');

    if (this.trainDriver) {
      this.trainDriver.emergencyStopAll();
    }

    if (this.hardware) {
      this.hardware.emergencyStop();
    }

    this.renderer.render();
  }

  /**
   * Start update loop
   */
  startUpdateLoop() {
    this.updateInterval = setInterval(() => {
      this.update();
    }, 100);

    // Start train driver
    if (this.trainDriver) {
      this.trainDriver.start();
    }
  }

  /**
   * Update loop
   */
  update() {
    // Update signals
    this.layout.updateSignals();

    // Update trains
    this.layout.updateTrains(0.1);

    // Update train info display if train selected
    if (this.currentTrain) {
      this.updateTrainInfo();
    }

    // Render
    this.renderer.render();
  }

  /**
   * Save layout to file
   */
  saveLayout() {
    const data = this.layout.toJSON();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'layout.json';
    a.click();

    URL.revokeObjectURL(url);

    this.setStatus('Layout saved');
  }

  /**
   * Load layout from file
   */
  loadLayout() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';

    input.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          this.layout = Layout.fromJSON(data, Block, Switch, Signal, Platform, Train);
          this.renderer.layout = this.layout;
          this.editor.layout = this.layout;
          this.routePlanner = new RoutePlanner(this.layout);
          this.trainDriver = new TrainDriver(this.layout, this.hardware);

          this.updateComponentLists();
          this.renderer.render();
          this.setStatus('Layout loaded');
        } catch (error) {
          this.setStatus('Error loading layout: ' + error.message);
          console.error('Load error:', error);
        }
      };

      reader.readAsText(file);
    });

    input.click();
  }

  /**
   * Create new layout
   */
  newLayout() {
    if (confirm('Create new layout? Current layout will be lost.')) {
      this.layout = new Layout({ gridWidth: 100, gridHeight: 100, cellSize: 40 });
      this.renderer.layout = this.layout;
      this.editor.layout = this.layout;
      this.routePlanner = new RoutePlanner(this.layout);
      this.trainDriver = new TrainDriver(this.layout, this.hardware);

      this.updateComponentLists();
      this.renderer.render();
      this.setStatus('New layout created');
    }
  }

  /**
   * Component selected handler
   */
  onComponentSelected(component) {
    if (!component) return;

    // Update status
    this.setStatus(`Selected: ${component.id} (${component.type})`);
  }

  /**
   * Set status message
   */
  setStatus(message) {
    document.getElementById('status-message').textContent = message;
  }

  /**
   * Update zoom display
   */
  updateZoomDisplay() {
    const zoomPercent = Math.round(this.renderer.zoom * 100);
    document.querySelector('.zoom-level').textContent = `${zoomPercent}%`;
  }
}

// Initialize app when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  window.atcsApp = new ATCSApp();
});
