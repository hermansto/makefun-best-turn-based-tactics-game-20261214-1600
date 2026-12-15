// Tactics game logic for turn-based tactics game
// Grid-based movement and combat system

export const GRID_SIZE = 20; // 20x20 grid
export const TILE_SIZE = 36; // Tile size in pixels (matches block height)

// Unit types
export const UNIT_TYPES = {
  MELEE: 'melee',
  RANGED: 'ranged',
  SUPPORT: 'support'
};

// Unit class
export class Unit {
  constructor(x, y, type, hp, atk, rng, moveSpeed) {
    this.x = x;
    this.y = y;
    this.type = type;
    this.hp = hp;
    this.atk = atk;
    this.rng = rng;
    this.moveSpeed = moveSpeed;
    this.alive = true;
  }

  // Move to a target position with pathfinding
  moveTo(targetX, targetY, grid) {
    // Simple pathfinding: move one step closer to target
    let dx = targetX - this.x;
    let dy = targetY - this.y;
    let stepX = 0;
    let stepY = 0;
    
    if (Math.abs(dx) > 0) {
      stepX = Math.sign(dx);
    }
    if (Math.abs(dy) > 0) {
      stepY = Math.sign(dy);
    }
    
    // Move one step at a time
    let newX = this.x + stepX;
    let newY = this.y + stepY;
    
    // Check if the new position is valid (within grid and not blocked)
    if (this.isValidPosition(newX, newY, grid)) {
      this.x = newX;
      this.y = newY;
      return true;
    }
    
    return false;
  }

  // Check if position is valid
  isValidPosition(x, y, grid) {
    return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE && !grid.isOccupied(x, y);
  }

  // Attack target
  attack(target) {
    if (this.isInRange(target)) {
      target.hp -= this.atk;
      if (target.hp <= 0) {
        target.alive = false;
      }
      return true;
    }
    return false;
  }

  // Check if target is in range
  isInRange(target) {
    const dx = Math.abs(target.x - this.x);
    const dy = Math.abs(target.y - this.y);
    if (this.type === UNIT_TYPES.MELEE) {
      return dx + dy <= 1; // Adjacent tiles
    } else if (this.type === UNIT_TYPES.RANGED) {
      return dx + dy <= this.rng; // Manhattan distance
    } else if (this.type === UNIT_TYPES.SUPPORT) {
      return dx + dy <= this.rng; // Can heal allies within range
    }
    return false;
  }

  // Check if unit is alive
  isAlive() {
    return this.alive && this.hp > 0;
  }
}

// Game state
export class GameState {
  constructor() {
    this.grid = this.createEmptyGrid();
    this.units = []; // All units on the field
    this.turn = 'player'; // 'player' or 'enemy'
    this.selectedUnit = null;
  }

  // Create empty grid
  createEmptyGrid() {
    return {
      cells: [],
      isOccupied: (x, y) => false
    };
  }

  // Initialize game with sample units
  init() {
    // Create player units
    this.units.push(new Unit(2, 2, UNIT_TYPES.MELEE, 100, 20, 1, 2));
    this.units.push(new Unit(5, 5, UNIT_TYPES.RANGED, 80, 15, 3, 2));
    this.units.push(new Unit(8, 2, UNIT_TYPES.SUPPORT, 120, 10, 2, 3));
    
    // Create enemy units
    this.units.push(new Unit(18, 2, UNIT_TYPES.MELEE, 120, 25, 1, 2));
    this.units.push(new Unit(15, 5, UNIT_TYPES.RANGED, 90, 18, 3, 2));
    this.units.push(new Unit(12, 8, UNIT_TYPES.MELEE, 110, 22, 1, 2));
  }

  // Get all alive units for a player
  getPlayerUnits() {
    return this.units.filter(unit => unit.isAlive() && this.isPlayerUnit(unit));
  }

  // Get all alive enemy units
  getEnemyUnits() {
    return this.units.filter(unit => unit.isAlive() && !this.isPlayerUnit(unit));
  }

  // Check if unit belongs to player
  isPlayerUnit(unit) {
    // In a real game, this would check team affiliation
    // For simplicity, we'll assume units with even indices are player units
    return unit === this.units[0] || unit === this.units[2] || unit === this.units[4];
  }

  // Check if unit is in range of another unit
  isInRange(attacker, target) {
    return attacker.isInRange(target);
  }

  // Select a unit for the current turn
  selectUnit(unitIndex) {
    const units = this.turn === 'player' ? this.getPlayerUnits() : this.getEnemyUnits();
    if (unitIndex >= 0 && unitIndex < units.length) {
      this.selectedUnit = units[unitIndex];
      return true;
    }
    return false;
  }

  // Move selected unit to target position
  moveSelectedUnit(targetX, targetY) {
    if (this.selectedUnit && this.turn === 'player') {
      return this.selectedUnit.moveTo(targetX, targetY, this.grid);
    }
    return false;
  }

  // Attack selected unit
  attackSelectedUnit(targetIndex) {
    if (this.selectedUnit && this.turn === 'player') {
      const target = this.units[targetIndex];
      if (this.selectedUnit.isInRange(target)) {
        this.selectedUnit.attack(target);
        // End player turn after attack
        this.endTurn();
        return true;
      }
    }
    return false;
  }

  // Enemy AI: simple state machine
  enemyAI() {
    const enemyUnits = this.getEnemyUnits();
    if (enemyUnits.length === 0) return;

    // Find closest player unit
    let target = null;
    let minDistance = Infinity;
    
    for (const unit of enemyUnits) {
      for (const playerUnit of this.getPlayerUnits()) {
        const dx = Math.abs(unit.x - playerUnit.x);
        const dy = Math.abs(unit.y - playerUnit.y);
        const distance = dx + dy;
        if (distance < minDistance) {
          minDistance = distance;
          target = playerUnit;
        }
      }
    }

    if (target) {
      // Simple AI: move toward target if possible
      if (this.moveEnemyUnitToward(target)) {
        // If moved, check if in range to attack
        if (this.selectedUnit && this.isInRange(this.selectedUnit, target)) {
          this.selectedUnit.attack(target);
        }
      }
    }
  }

  // Move enemy unit toward target
  moveEnemyUnitToward(target) {
    const enemyUnits = this.getEnemyUnits();
    for (const unit of enemyUnits) {
      // Simple pathfinding: try to move closer to target
      let dx = target.x - unit.x;
      let dy = target.y - unit.y;
      let stepX = 0;
      let stepY = 0;
      
      if (dx > 0) stepX = 1;
      if (dx < 0) stepX = -1;
      if (dy > 0) stepY = 1;
      if (dy < 0) stepY = -1;
      
      let newX = unit.x + stepX;
      let newY = unit.y + stepY;
      
      if (unit.isValidPosition(newX, newY, this.grid)) {
        unit.x = newX;
        unit.y = newY;
        return true;
      }
    }
    return false;
  }

  // End current turn
  endTurn() {
    this.turn = this.turn === 'player' ? 'enemy' : 'player';
    this.selectedUnit = null;
    
    // Enemy AI after player turn
    if (this.turn === 'enemy') {
      this.enemyAI();
    }
  }
}

// Initialize the game
export function initGame() {
  const state = new GameState();
  state.init();
  return state;
}