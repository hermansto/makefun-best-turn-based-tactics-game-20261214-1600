// Modified render.js for turn-based tactics game
// Drawing only: the world's state and the current screen in, pixels out. The 1280x720 playfield
// is scaled to fit the window and centred, the margin filled with the backdrop colour. Flat
// rectangles and circles, canvas text for the HUD and the panels. Text that holds a number is
// rebuilt only when the number changes, so a frame allocates nothing.

import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { Unit } from './tactics/tactics.js'; // Import Unit class

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 600, top: 134, line: 34, bottom: 70 };
const LIFE_SIZE = 20;
const LIFE_GAP = 8;

/** Unit rendering helpers */
function drawUnit(ctx, unit, scale) {
  // Draw unit based on type
  let x = unit.x * scale;
  let y = unit.y * scale;
  let size = unit.type === 'melee' ? 24 : unit.type === 'ranged' ? 32 : 28;
  
  ctx.fillStyle = PALETTE.player;
  ctx.fillRect(x, y, size, size);
  
  // Add simple visual indicators based on type
  if (unit.type === 'melee') {
    // Draw a small triangle to indicate melee
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.moveTo(x + size/2, y);
    ctx.lineTo(x + size/4, y + size);
    ctx.lineTo(x + 3*size/4, y);
    ctx.closePath();
    ctx.fill();
  } else if (unit.type === 'ranged') {
    // Draw a circle to indicate ranged
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(x + size/2, y + size/2, size/4, 0, Math.PI * 2);
    ctx.fill();
  } else if (unit.type === 'support') {
    // Draw a star to indicate support
    ctx.fillStyle = 'white';
    for (let i = 0; i < 5; i++) {
      const angle = (Math.PI / 5) * (i * 2);
      const innerAngle = angle + Math.PI / 10;
      const radius1 = size/3;
      const radius2 = size/6;
      ctx.beginPath();
      ctx.moveTo(x + size/2 + Math.cos(angle) * radius1, y + size/2 + Math.sin(angle) * radius1);
      ctx.lineTo(x + size/2 + Math.cos(innerAngle) * radius2, y + size/2 + Math.sin(innerAngle) * radius2);
      ctx.lineTo(x + size/2 + Math.cos(angle) * radius1, y + size/2 + Math.sin(angle) * radius1);
      ctx.closePath();
      ctx.fill();
    }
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
    this.units.push(new Unit(2, 2, 'melee', 100, 20, 1, 2));
    this.units.push(new Unit(5, 5, 'ranged', 80, 15, 3, 2));
    this.units.push(new Unit(8, 2, 'support', 120, 10, 2, 3));
    
    // Create enemy units
    this.units.push(new Unit(18, 2, 'melee', 120, 25, 1, 2));
    this.units.push(new Unit(15, 5, 'ranged', 90, 18, 3, 2));
    this.units.push(new Unit(12, 8, 'melee', 110, 22, 1, 2));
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