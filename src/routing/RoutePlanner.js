/**
 * Route Planner
 * Finds paths through the layout, handles interlocking and switch settings
 * Uses A* pathfinding algorithm
 */
class RoutePlanner {
  constructor(layout) {
    this.layout = layout;
    this.activeRoutes = new Map();
    this.routeIdCounter = 0;
  }

  /**
   * Plan a route from start to destination
   * @param {string} startBlockId - Starting block ID
   * @param {string} startDirection - Direction in start block ('forward' or 'backward')
   * @param {string} destinationId - Destination block, signal, or platform ID
   * @param {string} destinationType - Type of destination ('block', 'signal', 'platform')
   * @param {object} train - Train object (for checking constraints)
   * @returns {object} Route object or null if no path found
   */
  findRoute(startBlockId, startDirection, destinationId, destinationType, train = null) {
    const startBlock = this.layout.getBlock(startBlockId);
    if (!startBlock) {
      console.error('Start block not found:', startBlockId);
      return null;
    }

    // Get destination component
    let destination = null;
    let destinationBlockId = null;

    switch (destinationType) {
      case 'block':
        destination = this.layout.getBlock(destinationId);
        destinationBlockId = destinationId;
        break;
      case 'signal':
        destination = this.layout.getSignal(destinationId);
        destinationBlockId = destination ? destination.blockId : null;
        break;
      case 'platform':
        destination = this.layout.getPlatform(destinationId);
        destinationBlockId = destination ? destination.blockId : null;
        break;
    }

    if (!destination || !destinationBlockId) {
      console.error('Destination not found:', destinationId);
      return null;
    }

    // A* pathfinding
    const path = this.findPath(startBlockId, startDirection, destinationBlockId, train);

    if (!path) {
      console.log('No path found from', startBlockId, 'to', destinationId);
      return null;
    }

    // Create route object
    const routeId = `route${this.routeIdCounter++}`;
    const route = {
      id: routeId,
      startBlockId,
      startDirection,
      destinationId,
      destinationType,
      path,
      locked: false,
      trainId: train ? train.id : null
    };

    return route;
  }

  /**
   * A* pathfinding algorithm
   */
  findPath(startBlockId, startDirection, goalBlockId, train) {
    const openSet = [];
    const closedSet = new Set();
    const cameFrom = new Map();
    const gScore = new Map();
    const fScore = new Map();

    // Start node: {blockId, direction, port}
    const startNode = {
      blockId: startBlockId,
      direction: startDirection,
      port: startDirection // 'forward' or 'backward'
    };

    const startKey = this.nodeKey(startNode);

    openSet.push(startNode);
    gScore.set(startKey, 0);
    fScore.set(startKey, this.heuristic(startBlockId, goalBlockId));

    let iterations = 0;
    const maxIterations = 1000;

    while (openSet.length > 0 && iterations < maxIterations) {
      iterations++;

      // Get node with lowest fScore
      openSet.sort((a, b) => {
        const aScore = fScore.get(this.nodeKey(a)) || Infinity;
        const bScore = fScore.get(this.nodeKey(b)) || Infinity;
        return aScore - bScore;
      });

      const current = openSet.shift();
      const currentKey = this.nodeKey(current);

      // Check if we reached the goal
      if (current.blockId === goalBlockId) {
        return this.reconstructPath(cameFrom, current);
      }

      closedSet.add(currentKey);

      // Get neighbors
      const neighbors = this.getNeighbors(current, train);

      for (const neighbor of neighbors) {
        const neighborKey = this.nodeKey(neighbor);

        if (closedSet.has(neighborKey)) continue;

        // Calculate tentative gScore
        const tentativeGScore = gScore.get(currentKey) + neighbor.cost;

        if (!openSet.find(n => this.nodeKey(n) === neighborKey)) {
          openSet.push(neighbor);
        } else if (tentativeGScore >= (gScore.get(neighborKey) || Infinity)) {
          continue;
        }

        // This path is the best so far
        cameFrom.set(neighborKey, current);
        gScore.set(neighborKey, tentativeGScore);
        fScore.set(neighborKey, tentativeGScore + this.heuristic(neighbor.blockId, goalBlockId));
      }
    }

    // No path found
    return null;
  }

  /**
   * Get neighbors of current node
   */
  getNeighbors(node, train) {
    const neighbors = [];
    const component = this.layout.getBlock(node.blockId) || this.layout.getSwitch(node.blockId);

    if (!component) return neighbors;

    if (component.type === 'block') {
      // Get connection at the exit port
      const connection = component.connections[node.port === 'forward' ? 'forward' : 'backward'];

      if (connection) {
        const neighbor = this.createNeighborNode(component, node, connection, train);
        if (neighbor) neighbors.push(neighbor);
      }

    } else if (component.type === 'switch') {
      // Switch can go to multiple outputs
      const exits = ['straight', 'reverse', 'entry'];

      for (const exitPort of exits) {
        if (exitPort === node.port) continue; // Can't go back

        const connection = component.connections[exitPort];
        if (connection) {
          const neighbor = this.createNeighborNode(component, node, connection, train);
          if (neighbor) {
            neighbor.switchPosition = component.getRequiredPosition(node.port, exitPort);
            neighbors.push(neighbor);
          }
        }
      }
    }

    return neighbors;
  }

  /**
   * Create neighbor node
   */
  createNeighborNode(currentComponent, currentNode, connection, train) {
    let nextComponent = null;

    if (connection.type === 'block') {
      nextComponent = this.layout.getBlock(connection.id);
    } else if (connection.type === 'switch') {
      nextComponent = this.layout.getSwitch(connection.id);
    }

    if (!nextComponent) return null;

    // Check if train can use this component
    if (train && nextComponent.type === 'block') {
      if (!nextComponent.canAccept(train)) return null;

      // Check one-way restriction
      if (nextComponent.direction === 'one-way') {
        // Determine if we're going the right way
        const enteringFrom = connection.port;
        if (nextComponent.oneWayDirection === 'forward' && enteringFrom === 'forward') return null;
        if (nextComponent.oneWayDirection === 'backward' && enteringFrom === 'backward') return null;
      }
    }

    // Calculate cost
    let cost = 1;

    if (nextComponent.type === 'block') {
      // Cost based on length and speed limit
      cost = nextComponent.length / nextComponent.speedLimit;

      // Penalty for occupied or locked blocks
      if (nextComponent.occupied) cost += 1000;
      if (nextComponent.locked && (!train || nextComponent.routeId !== train.routeId)) cost += 1000;
    } else if (nextComponent.type === 'switch') {
      cost = 0.5;

      // Penalty for occupied switches
      if (nextComponent.occupied) cost += 1000;
      if (nextComponent.mode === 'manual') cost += 100; // Prefer automatic switches
    }

    const neighborNode = {
      blockId: connection.id,
      componentType: nextComponent.type,
      port: connection.port,
      direction: currentNode.direction,
      cost,
      switchPosition: null
    };

    return neighborNode;
  }

  /**
   * Heuristic function for A* (straight-line distance)
   */
  heuristic(blockId1, blockId2) {
    const block1 = this.layout.getBlock(blockId1);
    const block2 = this.layout.getBlock(blockId2);

    if (!block1 || !block2) return 0;

    const dx = block2.gridX - block1.gridX;
    const dy = block2.gridY - block1.gridY;

    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Create unique key for node
   */
  nodeKey(node) {
    return `${node.blockId}:${node.port}`;
  }

  /**
   * Reconstruct path from A* search
   */
  reconstructPath(cameFrom, current) {
    const path = [current];

    let currentKey = this.nodeKey(current);

    while (cameFrom.has(currentKey)) {
      current = cameFrom.get(currentKey);
      path.unshift(current);
      currentKey = this.nodeKey(current);
    }

    return path;
  }

  /**
   * Establish a route (lock blocks, set switches)
   */
  establishRoute(route) {
    if (!route || !route.path) return false;

    const blocksToLock = [];
    const switchesToSet = [];

    // Go through path and prepare components
    for (let i = 0; i < route.path.length; i++) {
      const node = route.path[i];

      if (node.componentType === 'block' || !node.componentType) {
        const block = this.layout.getBlock(node.blockId);
        if (block) {
          blocksToLock.push(block);
        }
      } else if (node.componentType === 'switch') {
        const switchObj = this.layout.getSwitch(node.blockId);
        if (switchObj && node.switchPosition) {
          switchesToSet.push({ switchObj, position: node.switchPosition });
        }
      }
    }

    // Check if all components are available
    for (const block of blocksToLock) {
      if (block.occupied || (block.locked && block.routeId !== route.id)) {
        console.error('Cannot establish route: block', block.id, 'is not available');
        return false;
      }
    }

    for (const { switchObj } of switchesToSet) {
      if (switchObj.mode === 'occupied') {
        console.error('Cannot establish route: switch', switchObj.id, 'is occupied');
        return false;
      }
    }

    // All clear, lock and set
    for (const block of blocksToLock) {
      block.lock(route.id);
    }

    for (const { switchObj, position } of switchesToSet) {
      switchObj.lock(route.id, position);
      this.layout.applyInterlocking(switchObj.id);
    }

    route.locked = true;
    this.activeRoutes.set(route.id, route);

    console.log('Route established:', route.id);
    return true;
  }

  /**
   * Release a route (unlock blocks and switches)
   */
  releaseRoute(routeId) {
    const route = this.activeRoutes.get(routeId);
    if (!route) return;

    // Unlock all blocks and switches
    for (const block of this.layout.blocks.values()) {
      if (block.routeId === routeId) {
        block.unlock();
      }
    }

    for (const switchObj of this.layout.switches.values()) {
      if (switchObj.routeId === routeId) {
        switchObj.unlock();
      }
    }

    route.locked = false;
    this.activeRoutes.delete(routeId);

    console.log('Route released:', routeId);
  }

  /**
   * Extend an existing route to a new destination
   */
  extendRoute(routeId, newDestinationId, newDestinationType, train) {
    const existingRoute = this.activeRoutes.get(routeId);
    if (!existingRoute) {
      console.error('Route not found:', routeId);
      return null;
    }

    // Get the last block in current route
    const lastNode = existingRoute.path[existingRoute.path.length - 1];
    const lastBlockId = lastNode.blockId;
    const lastDirection = lastNode.direction;

    // Find new path from last block to new destination
    const newRoute = this.findRoute(lastBlockId, lastDirection, newDestinationId, newDestinationType, train);

    if (!newRoute) {
      console.error('Cannot extend route: no path found');
      return null;
    }

    // Merge paths
    existingRoute.path = [...existingRoute.path, ...newRoute.path.slice(1)];
    existingRoute.destinationId = newDestinationId;
    existingRoute.destinationType = newDestinationType;

    // Establish the new portion
    if (!this.establishRoute(existingRoute)) {
      console.error('Cannot extend route: failed to establish');
      return null;
    }

    return existingRoute;
  }

  /**
   * Get route by ID
   */
  getRoute(routeId) {
    return this.activeRoutes.get(routeId);
  }

  /**
   * Get all active routes
   */
  getActiveRoutes() {
    return Array.from(this.activeRoutes.values());
  }
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = RoutePlanner;
}
