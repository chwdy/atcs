/**
 * Layout Editor
 * Handles user interaction for editing the layout
 */
class LayoutEditor {
  constructor(canvas, layout, renderer) {
    this.canvas = canvas;
    this.layout = layout;
    this.renderer = renderer;

    // Editor state
    this.mode = 'view'; // 'view', 'edit', 'control'
    this.tool = 'select'; // 'select', 'block', 'switch', 'signal', 'platform', 'connect'
    this.selectedComponent = null;

    // Mouse state
    this.mouseDown = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.dragStartX = 0;
    this.dragStartY = 0;

    // ID counters
    this.blockCounter = 0;
    this.switchCounter = 0;
    this.signalCounter = 0;
    this.platformCounter = 0;

    // Connection mode
    this.connectingFrom = null;
    this.connectingPort = null;

    this.setupEventListeners();
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Mouse events
    this.canvas.addEventListener('mousedown', (e) => this.onMouseDown(e));
    this.canvas.addEventListener('mousemove', (e) => this.onMouseMove(e));
    this.canvas.addEventListener('mouseup', (e) => this.onMouseUp(e));
    this.canvas.addEventListener('wheel', (e) => this.onWheel(e));
    this.canvas.addEventListener('click', (e) => this.onClick(e));

    // Context menu
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.onRightClick(e);
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => this.onKeyDown(e));
  }

  /**
   * Set editor mode
   */
  setMode(mode) {
    this.mode = mode;
    this.selectedComponent = null;
    this.connectingFrom = null;
    this.renderer.selectedComponent = null;
    this.renderer.render();
  }

  /**
   * Set editor tool
   */
  setTool(tool) {
    this.tool = tool;
    this.connectingFrom = null;
  }

  /**
   * Mouse down handler
   */
  onMouseDown(e) {
    this.mouseDown = true;
    this.dragStartX = e.offsetX;
    this.dragStartY = e.offsetY;
    this.lastMouseX = e.offsetX;
    this.lastMouseY = e.offsetY;
  }

  /**
   * Mouse move handler
   */
  onMouseMove(e) {
    // Update cursor position display
    const grid = this.renderer.screenToGrid(e.offsetX, e.offsetY);
    document.getElementById('cursor-position').textContent = `Grid: ${grid.x}, ${grid.y}`;

    // Panning in view mode
    if (this.mouseDown && this.mode === 'view') {
      const dx = e.offsetX - this.lastMouseX;
      const dy = e.offsetY - this.lastMouseY;
      this.renderer.pan(dx, dy);
    }

    // Highlight component under cursor
    const component = this.renderer.getComponentAt(e.offsetX, e.offsetY);
    if (component !== this.renderer.hoveredComponent) {
      this.renderer.hoveredComponent = component;
      this.renderer.render();
    }

    this.lastMouseX = e.offsetX;
    this.lastMouseY = e.offsetY;
  }

  /**
   * Mouse up handler
   */
  onMouseUp(e) {
    this.mouseDown = false;
  }

  /**
   * Click handler
   */
  onClick(e) {
    const grid = this.renderer.screenToGrid(e.offsetX, e.offsetY);

    if (this.mode === 'edit') {
      this.handleEditClick(grid.x, grid.y);
    } else if (this.mode === 'control') {
      this.handleControlClick(grid.x, grid.y);
    } else {
      // View mode - select component
      const component = this.layout.getComponentAt(grid.x, grid.y);
      this.selectComponent(component);
    }
  }

  /**
   * Handle click in edit mode
   */
  handleEditClick(gridX, gridY) {
    if (gridX < 0 || gridX >= this.layout.gridWidth ||
        gridY < 0 || gridY >= this.layout.gridHeight) {
      return;
    }

    const existing = this.layout.getComponentAt(gridX, gridY);

    if (this.tool === 'select') {
      this.selectComponent(existing);
    } else if (this.tool === 'block') {
      if (!existing) {
        this.addBlock(gridX, gridY);
      }
    } else if (this.tool === 'switch') {
      if (!existing) {
        this.addSwitch(gridX, gridY);
      }
    } else if (this.tool === 'signal') {
      if (!existing) {
        this.addSignal(gridX, gridY);
      }
    } else if (this.tool === 'platform') {
      if (!existing) {
        this.addPlatform(gridX, gridY);
      }
    } else if (this.tool === 'connect') {
      this.handleConnect(existing);
    } else if (this.tool === 'delete') {
      if (existing) {
        this.deleteComponent(existing);
      }
    }
  }

  /**
   * Handle click in control mode
   */
  handleControlClick(gridX, gridY) {
    const component = this.layout.getComponentAt(gridX, gridY);

    if (!component) return;

    if (component.type === 'block') {
      // Toggle block status
      this.toggleBlockStatus(component);
    } else if (component.type === 'switch') {
      // Toggle switch position
      this.toggleSwitchPosition(component);
    }
  }

  /**
   * Add block to layout
   */
  addBlock(gridX, gridY) {
    const block = new Block(`block${this.blockCounter++}`, {
      gridX,
      gridY,
      orientation: 'horizontal',
      length: 200,
      speedLimit: 80
    });

    this.layout.addBlock(block);
    this.renderer.render();
    this.dispatchEvent('componentAdded', { component: block });
  }

  /**
   * Add switch to layout
   */
  addSwitch(gridX, gridY) {
    const switchObj = new Switch(`switch${this.switchCounter++}`, {
      gridX,
      gridY,
      orientation: 'east'
    });

    this.layout.addSwitch(switchObj);
    this.renderer.render();
    this.dispatchEvent('componentAdded', { component: switchObj });
  }

  /**
   * Add signal to layout
   */
  addSignal(gridX, gridY) {
    const signal = new Signal(`signal${this.signalCounter++}`, {
      gridX,
      gridY,
      facing: 'east'
    });

    this.layout.addSignal(signal);
    this.renderer.render();
    this.dispatchEvent('componentAdded', { component: signal });
  }

  /**
   * Add platform to layout
   */
  addPlatform(gridX, gridY) {
    const platform = new Platform(`platform${this.platformCounter++}`, {
      gridX,
      gridY,
      orientation: 'horizontal',
      name: `Platform ${this.platformCounter}`
    });

    this.layout.addPlatform(platform);
    this.renderer.render();
    this.dispatchEvent('componentAdded', { component: platform });
  }

  /**
   * Delete component
   */
  deleteComponent(component) {
    this.layout.removeComponent(component.type, component.id);
    if (this.selectedComponent === component) {
      this.selectedComponent = null;
      this.renderer.selectedComponent = null;
    }
    this.renderer.render();
    this.dispatchEvent('componentDeleted', { component });
  }

  /**
   * Select component
   */
  selectComponent(component) {
    this.selectedComponent = component;
    this.renderer.selectedComponent = component;
    this.renderer.render();
    this.dispatchEvent('componentSelected', { component });
  }

  /**
   * Handle connection between components
   */
  handleConnect(component) {
    if (!component) return;

    if (!this.connectingFrom) {
      // Start connection
      this.connectingFrom = component;
      this.dispatchEvent('statusMessage', { message: 'Select destination component...' });
    } else {
      // Complete connection
      // For simplicity, connect forward port of first to backward port of second
      if (component !== this.connectingFrom) {
        if (this.connectingFrom.type === 'block' && component.type === 'block') {
          this.layout.connect(this.connectingFrom, 'forward', component, 'backward');
        } else if (this.connectingFrom.type === 'block' && component.type === 'switch') {
          this.layout.connect(this.connectingFrom, 'forward', component, 'entry');
        } else if (this.connectingFrom.type === 'switch' && component.type === 'block') {
          this.layout.connect(this.connectingFrom, 'straight', component, 'backward');
        }
        this.dispatchEvent('statusMessage', { message: 'Connection created' });
      }
      this.connectingFrom = null;
      this.renderer.render();
    }
  }

  /**
   * Toggle block status
   */
  toggleBlockStatus(block) {
    const statusCycle = ['black', 'yellow', 'green'];
    const currentIndex = statusCycle.indexOf(block.status);
    const nextIndex = (currentIndex + 1) % statusCycle.length;
    const nextStatus = statusCycle[nextIndex];

    switch (nextStatus) {
      case 'black':
        block.setVoltage(0);
        break;
      case 'yellow':
        block.setVoltage(2.5);
        break;
      case 'green':
        block.setVoltage(8);
        break;
    }

    this.renderer.render();
    this.dispatchEvent('componentChanged', { component: block });
  }

  /**
   * Toggle switch position
   */
  toggleSwitchPosition(switchObj) {
    const newPosition = switchObj.position === 'straight' ? 'reverse' : 'straight';
    switchObj.setPosition(newPosition);
    this.layout.applyInterlocking(switchObj.id);
    this.renderer.render();
    this.dispatchEvent('componentChanged', { component: switchObj });
  }

  /**
   * Right click handler (context menu)
   */
  onRightClick(e) {
    const component = this.renderer.getComponentAt(e.offsetX, e.offsetY);
    if (component) {
      this.showContextMenu(component, e.clientX, e.clientY);
    }
  }

  /**
   * Show context menu for component
   */
  showContextMenu(component, x, y) {
    // This would open a context menu
    // For now, just select the component
    this.selectComponent(component);
  }

  /**
   * Wheel handler (zoom)
   */
  onWheel(e) {
    e.preventDefault();

    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    this.renderer.setZoom(this.renderer.zoom * zoomFactor);
  }

  /**
   * Keyboard handler
   */
  onKeyDown(e) {
    // Delete key
    if (e.key === 'Delete' && this.selectedComponent && this.mode === 'edit') {
      this.deleteComponent(this.selectedComponent);
    }

    // Escape key
    if (e.key === 'Escape') {
      this.selectedComponent = null;
      this.connectingFrom = null;
      this.renderer.selectedComponent = null;
      this.renderer.render();
    }

    // Arrow keys for panning
    const panAmount = 20;
    if (e.key === 'ArrowLeft') {
      this.renderer.pan(panAmount, 0);
    } else if (e.key === 'ArrowRight') {
      this.renderer.pan(-panAmount, 0);
    } else if (e.key === 'ArrowUp') {
      this.renderer.pan(0, panAmount);
    } else if (e.key === 'ArrowDown') {
      this.renderer.pan(0, -panAmount);
    }

    // Tool shortcuts (when in edit mode)
    if (this.mode === 'edit') {
      if (e.key === 'b') this.setTool('block');
      if (e.key === 's') this.setTool('switch');
      if (e.key === 'g') this.setTool('signal');
      if (e.key === 'p') this.setTool('platform');
      if (e.key === 'c') this.setTool('connect');
      if (e.key === 'd') this.setTool('delete');
      if (e.key === 'v') this.setTool('select');
    }
  }

  /**
   * Dispatch custom event
   */
  dispatchEvent(eventName, detail) {
    const event = new CustomEvent(eventName, { detail });
    document.dispatchEvent(event);
  }
}
