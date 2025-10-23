# N-Gauge ATCS - Automatic Train Control System

A complete automatic train control system for N-gauge model railways, supporting Arduino and Raspberry Pi hardware interfaces.

## Features

### Core System
- **Grid-based layout editor** similar to the "Rail Route" game
- **Automatic route planning** with A* pathfinding algorithm
- **Interlocking system** for switches and crossovers
- **Signal-based speed control** (green/yellow/red aspects)
- **Voltage-based train control** for different train models
- **Hardware abstraction layer** supporting Arduino, Raspberry Pi, and mock interfaces
- **Real-time occupation detection**
- **ATCS-style UI** with gray background and status colors

### Track Components

#### Blocks (Track Sections)
- Variable length and speed limits
- Minimum curve radius restrictions
- One-way or bi-directional operation
- Three status modes:
  - **Green**: Active with running voltage
  - **Yellow**: Lights mode (low voltage)
  - **Black**: Off (no voltage)
- Automatic voltage synchronization between connected blocks

#### Switches (Turnouts)
- Three-port connections: entry, straight, reverse
- Kato switch wiring logic support
- Four operating modes:
  - **Auto**: Normal operation with interlocking
  - **Manual**: Manual control only
  - **Planned**: Locked by route planner
  - **Occupied**: Train is using the switch
- Support for 2-way and 4-way crossovers with interlocking

#### Signals
- Three aspects:
  - **Green**: Maximum speed (3+ clear blocks ahead)
  - **Yellow**: Reduced speed (2 clear blocks ahead)
  - **Red**: Stop (1 or fewer clear blocks ahead)
- Automatic aspect updates based on block occupation

#### Platforms
- Station stops with length parameters
- Must be adjacent to straight track
- Platform side configuration (left/right)

#### Trains
- Custom voltage-to-speed mapping for different train models
- Minimum curve radius requirements
- Length tracking
- Automatic speed control based on signals and speed limits
- Manual and automatic operation modes

## Architecture

### Software Components

```
src/
├── models/           # Core data models
│   ├── Block.js
│   ├── Switch.js
│   ├── Signal.js
│   ├── Platform.js
│   ├── Train.js
│   └── Layout.js
├── hardware/         # Hardware interface
│   ├── HardwareInterface.js
│   └── arduino_sketch.ino
├── routing/          # Route planning
│   └── RoutePlanner.js
└── controllers/      # Control logic
    └── TrainDriver.js

public/
├── index.html
├── css/
│   └── style.css
└── js/
    ├── renderer.js   # Canvas rendering
    ├── editor.js     # Layout editing
    └── app.js        # Main application
```

### Hardware Setup

#### Arduino
The system supports Arduino boards (Mega recommended) with:
- PWM outputs for voltage control (motor drivers like L298N)
- Digital outputs for switch control (relay boards)
- Analog inputs for current sensing (occupation detection)

See `src/hardware/arduino_sketch.ino` for the Arduino firmware.

**Pin Configuration:**
- PWM pins 3, 5, 6, 9, 10, 11, etc. for block voltage
- Digital pins 22-37 for direction control
- Analog pins A0-A15 for occupation sensors
- Digital pins 38-48 for switch control

#### Raspberry Pi
GPIO control support for direct hardware interfacing (implementation in progress).

#### Communication Protocol
Serial communication at 115200 baud:

**Commands (PC → Arduino):**
```
SET:blockId:voltage     # Set block voltage (-12 to +12)
GET:blockId             # Request sensor status
SWITCH:switchId:pos     # Set switch position (0=straight, 1=reverse)
ESTOP                   # Emergency stop
```

**Responses (Arduino → PC):**
```
SENSOR:blockId:status   # Sensor update (0=clear, 1=occupied)
ACK:command             # Command acknowledged
ERROR:message           # Error occurred
```

## Installation

### Prerequisites
- Modern web browser with Web Serial API support (Chrome, Edge)
- Arduino IDE (if using Arduino hardware)
- Node.js (optional, for development)

### Quick Start

1. Clone the repository:
```bash
git clone <repository-url>
cd atcs
```

2. Open the interface:
```bash
# Simple HTTP server
python -m http.server 8000

# Or using Node.js
npx http-server
```

3. Navigate to `http://localhost:8000/public/index.html`

### Hardware Setup

#### Arduino
1. Upload `src/hardware/arduino_sketch.ino` to your Arduino
2. Connect motor drivers, relays, and sensors according to pin configuration
3. In the web interface:
   - Select "Arduino (Serial)" from Hardware dropdown
   - Click "Connect" and select your Arduino port
   - Configure block/switch mappings

#### Mock Mode (Testing)
1. Select "Mock (Testing)" from Hardware dropdown
2. Click "Connect"
3. Use the interface to test without physical hardware

## Usage

### Interface Modes

#### View Mode
- Pan the canvas by dragging
- Zoom with mouse wheel
- Select components by clicking
- View component status and information

#### Edit Mode
- Add components: Press `B` (block), `S` (switch), `G` (signal), `P` (platform)
- Connect components: Press `C`, then click two components
- Delete: Press `D` or Delete key
- Move view: Arrow keys

#### Control Mode
- Click blocks to toggle status (off → lights → active)
- Click switches to change position
- Use train control panel for speed adjustment

### Route Planning

1. Select starting block from dropdown
2. Select destination (block, signal, or platform)
3. Optionally select train
4. Click "Plan Route"
5. System will:
   - Find optimal path using A* algorithm
   - Set all switches to correct positions
   - Lock the route
   - Apply interlocking rules

### Train Control

#### Automatic Mode
- Train follows signals automatically
- Speed adjusts based on signal aspects
- Respects block speed limits
- Stops at red signals

#### Manual Mode
- Use speed slider to control train directly
- Override automatic speed control
- Useful for shunting operations

### Emergency Stop
Click the red "EMERGENCY STOP" button to immediately cut power to all blocks.

## Track Layout Design

### Grid System
- Layout uses a grid-based system (similar to Rail Route game)
- Each grid cell represents 40x40 pixels (configurable)
- Components are placed on grid intersections

### Track Orientations
- **Horizontal**: Left to right
- **Vertical**: Top to bottom
- **Diagonal NE**: Bottom-left to top-right (45°)
- **Diagonal SE**: Top-left to bottom-right (45°)

### Drawing Rules
1. **Straight tracks**: Line from midpoint to midpoint
2. **45° turns**: Line from center to corner
3. **No 90° turns**: Use diagonal segments
4. **Switches**: Straight line + 45° diverging line

### Interlocking
Configure interlocking groups for crossovers:
```javascript
// Example: 2-way crossover
switch1.interlockGroup = 'crossover1';
switch1.interlockType = '2-way-crossover';
switch2.interlockGroup = 'crossover1';
switch2.interlockType = '2-way-crossover';
```

## Configuration

### Train Voltage-Speed Mapping
Customize for different train models:
```javascript
const train = new Train('T1', {
  voltageSpeedMap: {
    3: 0,    // Lights only
    4: 10,   // Very slow
    6: 30,
    8: 50,
    10: 70,
    12: 100  // Max speed
  }
});
```

### Block Properties
```javascript
const block = new Block('block1', {
  length: 200,          // mm
  speedLimit: 80,       // scale km/h
  minCurveRadius: 150,  // mm
  direction: 'bi-directional',
  gridX: 10,
  gridY: 10,
  orientation: 'horizontal'
});
```

### Signal Placement
```javascript
const signal = new Signal('signal1', {
  blockId: 'block1',
  position: 'forward',
  facing: 'east',
  blocksAhead: ['block2', 'block3', 'block4']
});
```

## Saving and Loading

### Save Layout
Click "Save Layout" to export layout as JSON file.

### Load Layout
Click "Load Layout" to import previously saved layout.

### Layout Format
```json
{
  "gridWidth": 100,
  "gridHeight": 100,
  "blocks": [...],
  "switches": [...],
  "signals": [...],
  "platforms": [...],
  "trains": [...]
}
```

## Development

### Adding New Features

#### New Component Type
1. Create model class in `src/models/`
2. Add rendering in `renderer.js`
3. Add editor support in `editor.js`
4. Update UI in `app.js`

#### Custom Hardware Interface
Extend `HardwareInterface` class:
```javascript
class CustomHardware extends HardwareInterface {
  async connect() {
    // Custom connection logic
  }

  async setVoltage(blockId, voltage) {
    // Custom voltage control
  }
}
```

### Testing
Use mock hardware mode for testing without physical hardware. The mock interface simulates sensor updates and accepts all commands.

## Troubleshooting

### Connection Issues
- **Arduino not detected**: Check USB cable and drivers
- **Permission denied**: Grant serial port permissions
- **Connection timeout**: Reset Arduino and try again

### Track Problems
- **Train not moving**: Check block voltage and connections
- **Erratic speed**: Check voltage mapping for your train model
- **Occupation not detected**: Verify current sensor thresholds

### Route Planning
- **No route found**: Check track connections
- **Route fails to establish**: Verify blocks are not locked or occupied
- **Switch won't change**: Check switch mode (may be in manual)

## License

MIT License

## Contributing

Contributions welcome! Please submit issues and pull requests.

## References

- N-gauge: 1:160 scale model railway
- ATCS: Automatic Train Control System
- Kato: Japanese model railway manufacturer
- Rail Route: Train dispatcher simulation game (UI inspiration)

## Credits

Developed for N-gauge model railway automation. Designed to work with standard DC track systems and Kato switch wiring.
