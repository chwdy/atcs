/**
 * Layout Renderer
 * Renders the track layout on canvas with grid system
 */
class LayoutRenderer {
  constructor(canvas, layout) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.layout = layout;

    // View settings
    this.offsetX = 0;
    this.offsetY = 0;
    this.zoom = 1.0;
    this.cellSize = layout.cellSize;

    // Colors
    this.colors = {
      grid: '#3a3a3a',
      gridMajor: '#4a4a4a',
      trackGreen: '#00ff00',
      trackYellow: '#ffff00',
      trackRed: '#ff0000',
      trackBlack: '#333333',
      trackOrange: '#ff8800',
      signalGreen: '#00ff00',
      signalYellow: '#ffff00',
      signalRed: '#ff0000',
      platform: '#4a90e2',
      text: '#e0e0e0',
      textDim: '#a0a0a0'
    };

    // Selection
    this.selectedComponent = null;
    this.hoveredComponent = null;

    // Initialize
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  /**
   * Resize canvas to container
   */
  resize() {
    const container = this.canvas.parentElement;
    this.canvas.width = container.clientWidth;
    this.canvas.height = container.clientHeight;
    this.render();
  }

  /**
   * Convert screen coordinates to grid coordinates
   */
  screenToGrid(screenX, screenY) {
    const gridX = Math.floor((screenX - this.offsetX) / (this.cellSize * this.zoom));
    const gridY = Math.floor((screenY - this.offsetY) / (this.cellSize * this.zoom));
    return { x: gridX, y: gridY };
  }

  /**
   * Convert grid coordinates to screen coordinates
   */
  gridToScreen(gridX, gridY) {
    const screenX = gridX * this.cellSize * this.zoom + this.offsetX;
    const screenY = gridY * this.cellSize * this.zoom + this.offsetY;
    return { x: screenX, y: screenY };
  }

  /**
   * Main render function
   */
  render() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // Draw grid
    this.drawGrid();

    // Draw components
    this.drawBlocks();
    this.drawSwitches();
    this.drawSignals();
    this.drawPlatforms();
    this.drawTrains();

    // Draw selection highlight
    if (this.selectedComponent) {
      this.drawSelection(this.selectedComponent);
    }
  }

  /**
   * Draw grid
   */
  drawGrid() {
    const ctx = this.ctx;
    const cellSize = this.cellSize * this.zoom;

    // Calculate visible grid range
    const startX = Math.floor(-this.offsetX / cellSize);
    const startY = Math.floor(-this.offsetY / cellSize);
    const endX = Math.ceil((this.canvas.width - this.offsetX) / cellSize);
    const endY = Math.ceil((this.canvas.height - this.offsetY) / cellSize);

    ctx.strokeStyle = this.colors.grid;
    ctx.lineWidth = 1;

    // Vertical lines
    for (let x = startX; x <= endX; x++) {
      if (x < 0 || x >= this.layout.gridWidth) continue;

      const screenX = x * cellSize + this.offsetX;

      // Major grid lines every 5 cells
      if (x % 5 === 0) {
        ctx.strokeStyle = this.colors.gridMajor;
        ctx.lineWidth = 1.5;
      } else {
        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 1;
      }

      ctx.beginPath();
      ctx.moveTo(screenX, 0);
      ctx.lineTo(screenX, this.canvas.height);
      ctx.stroke();
    }

    // Horizontal lines
    for (let y = startY; y <= endY; y++) {
      if (y < 0 || y >= this.layout.gridHeight) continue;

      const screenY = y * cellSize + this.offsetY;

      // Major grid lines every 5 cells
      if (y % 5 === 0) {
        ctx.strokeStyle = this.colors.gridMajor;
        ctx.lineWidth = 1.5;
      } else {
        ctx.strokeStyle = this.colors.grid;
        ctx.lineWidth = 1;
      }

      ctx.beginPath();
      ctx.moveTo(0, screenY);
      ctx.lineTo(this.canvas.width, screenY);
      ctx.stroke();
    }
  }

  /**
   * Draw all blocks
   */
  drawBlocks() {
    for (const block of this.layout.blocks.values()) {
      this.drawBlock(block);
    }
  }

  /**
   * Draw a single block
   */
  drawBlock(block) {
    const ctx = this.ctx;
    const pos = this.gridToScreen(block.gridX, block.gridY);
    const cellSize = this.cellSize * this.zoom;

    // Get color based on status
    let color = this.colors.trackBlack;
    switch (block.status) {
      case 'green':
        color = this.colors.trackGreen;
        break;
      case 'yellow':
        color = this.colors.trackYellow;
        break;
      case 'red':
        color = this.colors.trackRed;
        break;
    }

    ctx.strokeStyle = color;
    ctx.lineWidth = 4 * this.zoom;

    // Draw track based on orientation
    const centerX = pos.x + cellSize / 2;
    const centerY = pos.y + cellSize / 2;

    ctx.beginPath();

    switch (block.orientation) {
      case 'horizontal':
        // Horizontal line from left to right
        ctx.moveTo(pos.x, centerY);
        ctx.lineTo(pos.x + cellSize, centerY);
        break;

      case 'vertical':
        // Vertical line from top to bottom
        ctx.moveTo(centerX, pos.y);
        ctx.lineTo(centerX, pos.y + cellSize);
        break;

      case 'diagonal-ne':
        // 45° from bottom-left to top-right
        ctx.moveTo(pos.x, pos.y + cellSize);
        ctx.lineTo(pos.x + cellSize, pos.y);
        break;

      case 'diagonal-se':
        // 45° from top-left to bottom-right
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(pos.x + cellSize, pos.y + cellSize);
        break;
    }

    ctx.stroke();

    // Draw block ID if zoomed in enough
    if (this.zoom > 0.5) {
      ctx.fillStyle = this.colors.textDim;
      ctx.font = `${10 * this.zoom}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(block.id, centerX, pos.y + cellSize - 5 * this.zoom);
    }

    // Draw occupation indicator
    if (block.occupied) {
      ctx.fillStyle = this.colors.trackRed;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 5 * this.zoom, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw locked indicator
    if (block.locked) {
      ctx.strokeStyle = this.colors.trackOrange;
      ctx.lineWidth = 2 * this.zoom;
      ctx.strokeRect(pos.x + 5, pos.y + 5, cellSize - 10, cellSize - 10);
    }
  }

  /**
   * Draw all switches
   */
  drawSwitches() {
    for (const switchObj of this.layout.switches.values()) {
      this.drawSwitch(switchObj);
    }
  }

  /**
   * Draw a single switch
   */
  drawSwitch(switchObj) {
    const ctx = this.ctx;
    const pos = this.gridToScreen(switchObj.gridX, switchObj.gridY);
    const cellSize = this.cellSize * this.zoom;

    // Get color based on status
    let color = this.colors.trackBlack;
    switch (switchObj.status) {
      case 'green':
        color = this.colors.trackGreen;
        break;
      case 'yellow':
        color = this.colors.trackYellow;
        break;
    }

    // Get mode color
    let modeColor = null;
    switch (switchObj.mode) {
      case 'manual':
        modeColor = this.colors.trackYellow;
        break;
      case 'planned':
        modeColor = this.colors.trackOrange;
        break;
      case 'occupied':
        modeColor = this.colors.trackRed;
        break;
    }

    ctx.lineWidth = 4 * this.zoom;

    const centerX = pos.x + cellSize / 2;
    const centerY = pos.y + cellSize / 2;

    // Draw straight route (always visible)
    ctx.strokeStyle = color;
    ctx.beginPath();

    // Straight line based on orientation
    switch (switchObj.orientation) {
      case 'east':
        // Entry from left, straight to right
        ctx.moveTo(pos.x, centerY);
        ctx.lineTo(pos.x + cellSize, centerY);
        break;
      case 'west':
        ctx.moveTo(pos.x + cellSize, centerY);
        ctx.lineTo(pos.x, centerY);
        break;
      case 'north':
        ctx.moveTo(centerX, pos.y + cellSize);
        ctx.lineTo(centerX, pos.y);
        break;
      case 'south':
        ctx.moveTo(centerX, pos.y);
        ctx.lineTo(centerX, pos.y + cellSize);
        break;
    }

    ctx.stroke();

    // Draw reverse route (45° diverging)
    ctx.strokeStyle = switchObj.position === 'reverse' ? color : this.colors.trackBlack;
    ctx.lineWidth = switchObj.position === 'reverse' ? 4 * this.zoom : 2 * this.zoom;
    ctx.beginPath();

    switch (switchObj.orientation) {
      case 'east':
        // Diverge to top-right
        ctx.moveTo(pos.x, centerY);
        ctx.lineTo(pos.x + cellSize, pos.y);
        break;
      case 'west':
        ctx.moveTo(pos.x + cellSize, centerY);
        ctx.lineTo(pos.x, pos.y);
        break;
      case 'north':
        ctx.moveTo(centerX, pos.y + cellSize);
        ctx.lineTo(pos.x + cellSize, pos.y);
        break;
      case 'south':
        ctx.moveTo(centerX, pos.y);
        ctx.lineTo(pos.x, pos.y + cellSize);
        break;
    }

    ctx.stroke();

    // Draw mode indicator
    if (modeColor) {
      ctx.fillStyle = modeColor;
      ctx.beginPath();
      ctx.arc(centerX, centerY, 6 * this.zoom, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw switch ID
    if (this.zoom > 0.5) {
      ctx.fillStyle = this.colors.text;
      ctx.font = `${10 * this.zoom}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(switchObj.id, centerX, pos.y + cellSize - 5 * this.zoom);
    }
  }

  /**
   * Draw all signals
   */
  drawSignals() {
    for (const signal of this.layout.signals.values()) {
      this.drawSignal(signal);
    }
  }

  /**
   * Draw a single signal
   */
  drawSignal(signal) {
    const ctx = this.ctx;
    const pos = this.gridToScreen(signal.gridX, signal.gridY);
    const cellSize = this.cellSize * this.zoom;

    // Get aspect color
    let color = this.colors.signalRed;
    switch (signal.aspect) {
      case 'green':
        color = this.colors.signalGreen;
        break;
      case 'yellow':
        color = this.colors.signalYellow;
        break;
    }

    const centerX = pos.x + cellSize / 2;
    const centerY = pos.y + cellSize / 2;
    const radius = 8 * this.zoom;

    // Draw signal circle
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fill();

    // Draw direction bar
    ctx.strokeStyle = color;
    ctx.lineWidth = 3 * this.zoom;
    ctx.beginPath();

    const barLength = 12 * this.zoom;

    switch (signal.facing) {
      case 'north':
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX, centerY + barLength);
        break;
      case 'south':
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX, centerY - barLength);
        break;
      case 'east':
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX - barLength, centerY);
        break;
      case 'west':
        ctx.moveTo(centerX, centerY);
        ctx.lineTo(centerX + barLength, centerY);
        break;
    }

    ctx.stroke();
  }

  /**
   * Draw all platforms
   */
  drawPlatforms() {
    for (const platform of this.layout.platforms.values()) {
      this.drawPlatform(platform);
    }
  }

  /**
   * Draw a single platform
   */
  drawPlatform(platform) {
    const ctx = this.ctx;
    const pos = this.gridToScreen(platform.gridX, platform.gridY);
    const cellSize = this.cellSize * this.zoom;

    ctx.fillStyle = this.colors.platform;
    ctx.strokeStyle = this.colors.text;
    ctx.lineWidth = 2 * this.zoom;

    // Draw platform rectangle
    const padding = 8 * this.zoom;

    if (platform.orientation === 'horizontal') {
      const width = cellSize - padding * 2;
      const height = 12 * this.zoom;
      const y = platform.side === 'right'
        ? pos.y + cellSize / 2 + 8 * this.zoom
        : pos.y + cellSize / 2 - 8 * this.zoom - height;

      ctx.fillRect(pos.x + padding, y, width, height);
      ctx.strokeRect(pos.x + padding, y, width, height);
    } else {
      const width = 12 * this.zoom;
      const height = cellSize - padding * 2;
      const x = platform.side === 'right'
        ? pos.x + cellSize / 2 + 8 * this.zoom
        : pos.x + cellSize / 2 - 8 * this.zoom - width;

      ctx.fillRect(x, pos.y + padding, width, height);
      ctx.strokeRect(x, pos.y + padding, width, height);
    }

    // Draw platform name
    if (this.zoom > 0.6) {
      ctx.fillStyle = this.colors.text;
      ctx.font = `${9 * this.zoom}px monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(platform.name, pos.x + cellSize / 2, pos.y + cellSize - 3 * this.zoom);
    }
  }

  /**
   * Draw all trains
   */
  drawTrains() {
    for (const train of this.layout.trains.values()) {
      if (train.currentBlockId) {
        this.drawTrain(train);
      }
    }
  }

  /**
   * Draw a single train
   */
  drawTrain(train) {
    const block = this.layout.getBlock(train.currentBlockId);
    if (!block) return;

    const ctx = this.ctx;
    const pos = this.gridToScreen(block.gridX, block.gridY);
    const cellSize = this.cellSize * this.zoom;

    // Calculate train position within block
    const progress = train.positionInBlock / block.length;
    let trainX, trainY;

    switch (block.orientation) {
      case 'horizontal':
        trainX = pos.x + cellSize * progress;
        trainY = pos.y + cellSize / 2;
        break;
      case 'vertical':
        trainX = pos.x + cellSize / 2;
        trainY = pos.y + cellSize * progress;
        break;
      case 'diagonal-ne':
        trainX = pos.x + cellSize * progress;
        trainY = pos.y + cellSize * (1 - progress);
        break;
      case 'diagonal-se':
        trainX = pos.x + cellSize * progress;
        trainY = pos.y + cellSize * progress;
        break;
    }

    // Draw train
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 2 * this.zoom;

    ctx.beginPath();
    ctx.arc(trainX, trainY, 8 * this.zoom, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Draw train ID
    if (this.zoom > 0.5) {
      ctx.fillStyle = '#000000';
      ctx.font = `bold ${9 * this.zoom}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(train.id.substring(0, 2), trainX, trainY);
    }
  }

  /**
   * Draw selection highlight
   */
  drawSelection(component) {
    const ctx = this.ctx;
    const pos = this.gridToScreen(component.gridX, component.gridY);
    const cellSize = this.cellSize * this.zoom;

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2 * this.zoom;
    ctx.setLineDash([5 * this.zoom, 5 * this.zoom]);

    ctx.strokeRect(pos.x, pos.y, cellSize, cellSize);

    ctx.setLineDash([]);
  }

  /**
   * Set zoom level
   */
  setZoom(zoom) {
    const oldZoom = this.zoom;
    this.zoom = Math.max(0.25, Math.min(3.0, zoom));

    // Adjust offset to zoom towards center
    const centerX = this.canvas.width / 2;
    const centerY = this.canvas.height / 2;

    this.offsetX = centerX - (centerX - this.offsetX) * (this.zoom / oldZoom);
    this.offsetY = centerY - (centerY - this.offsetY) * (this.zoom / oldZoom);

    this.render();
  }

  /**
   * Pan view
   */
  pan(dx, dy) {
    this.offsetX += dx;
    this.offsetY += dy;
    this.render();
  }

  /**
   * Reset view
   */
  resetView() {
    this.zoom = 1.0;
    this.offsetX = 50;
    this.offsetY = 50;
    this.render();
  }

  /**
   * Get component at screen coordinates
   */
  getComponentAt(screenX, screenY) {
    const grid = this.screenToGrid(screenX, screenY);
    return this.layout.getComponentAt(grid.x, grid.y);
  }
}
