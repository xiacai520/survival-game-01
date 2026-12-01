// Emberwild — the survivor. Movement, hunger, health, the axe swing, and eating.
// The player object is plain data; this module is the only place that mutates it.
import { CFG } from './config.js';
import { nearestNodeInReach, removeNode, nodeYield, inPond } from './world.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    angle: -Math.PI / 2,
    moving: false,
    speed: CFG.playerSpeed,
    health: CFG.maxHealth,
    hunger: CFG.maxHunger,
    inventory: { wood: 0, stone: 0, berry: 0, mushroom: 0, meat: 0, cookedMeat: 0 },
    hasAxe: false,
    torches: 0,
    swingTimer: 0,
    swingAngle: 0,
    swingTarget: null,
    hurtFlash: 0,
    steps: 0,
  };
}

export function addToInventory(player, gains) {
  for (const [key, amount] of Object.entries(gains)) {
    player.inventory[key] = (player.inventory[key] || 0) + amount;
  }
}

export function movePlayer(player, input, dt, world) {
  let dx = 0;
  let dy = 0;
  if (input.held('w', 'ArrowUp')) dy -= 1;
  if (input.held('s', 'ArrowDown')) dy += 1;
  if (input.held('a', 'ArrowLeft')) dx -= 1;
  if (input.held('d', 'ArrowRight')) dx += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (!player.moving) return;
  const len = Math.hypot(dx, dy);
  dx /= len;
  dy /= len;
  player.angle = Math.atan2(dy, dx);
  const nx = player.x + dx * player.speed * dt;
  const ny = player.y + dy * player.speed * dt;
  const r = CFG.playerRadius;
  if (nx > r && nx < world.width - r && !inPond(world, nx, player.y, 6)) player.x = nx;
  if (ny > r && ny < world.height - r && !inPond(world, player.x, ny, 6)) player.y = ny;
  player.steps += player.speed * dt;
}

// One axe swing: hits a resource node or a wolf in front of the survivor.
export function swingAxe(player, world, wolves, onEvent) {
  if (player.swingTimer > 0) return;
  player.swingTimer = CFG.swingCooldown;
  player.swingAngle = player.angle;
  const reach = CFG.swingReach;
  const node = nearestNodeInReach(world, player.x, player.y, reach, player.angle);
  const wolf = nearestWolfInReach(wolves, player.x, player.y, reach, player.angle);
  // A wolf in range is always the more urgent target.
  if (wolf && (!node || wolf.dist <= nodeDist(world, player, node))) {
    damageWolf(wolf, player, onEvent);
    player.swingTarget = 'wolf';
    return;
  }
  if (node) {
    player.swingTarget = 'node';
    node.wobble = 1;
    node.hits -= player.hasAxe ? 2 : 1;
    onEvent({ type: 'chop', x: node.x, y: node.y });
    if (node.hits <= 0) {
      const gains = nodeYield(node.kind);
      if (player.hasAxe) {
        for (const k of Object.keys(gains)) gains[k] *= 2;
      }
      addToInventory(player, gains);
      onEvent({ type: 'gather', kind: node.kind, gains, x: node.x, y: node.y });
      removeNode(world, node);
    }
  } else {
    player.swingTarget = 'air';
    onEvent({ type: 'swing', x: player.x, y: player.y });
  }
}

function nodeDist(world, player, node) {
  return Math.hypot(node.x - player.x, node.y - player.y);
}

function nearestWolfInReach(wolves, x, y, reach, facingAngle) {
  let best = null;
  let bestScore = Infinity;
  for (const wolf of wolves) {
    const dx = wolf.x - x;
    const dy = wolf.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > reach + 10) continue;
    let diff = 0;
    if (dist > 4) {
      const ang = Math.atan2(dy, dx);
      diff = Math.abs(ang - facingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
    }
    const score = dist + diff * 30;
    if (score < bestScore) {
      bestScore = score;
      best = wolf;
      best.dist = dist;
    }
  }
  return best;
}

function damageWolf(wolf, player, onEvent) {
  wolf.health -= player.hasAxe ? 16 : 10;
  wolf.flash = 1;
  wolf.knockX = Math.cos(player.angle) * 140;
  wolf.knockY = Math.sin(player.angle) * 140;
  onEvent({ type: 'hitWolf', x: wolf.x, y: wolf.y });
}

// Hunger drains steadily; an empty stomach eats health instead.
export function drainHunger(player, dt, raining) {
  const rate = CFG.hungerDrainPerSec * (raining ? 1.25 : 1);
  player.hunger = Math.max(0, player.hunger - rate * dt);
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - CFG.starveDamagePerSec * dt);
  }
}

export function eatFood(player, kind) {
  const value = CFG.foodValue[kind];
  if (value === undefined) return false;
  if (kind === 'cookedMeat' || kind === 'meat') {
    if (player.inventory[kind] <= 0) return false;
    player.inventory[kind] -= 1;
  } else if (player.inventory[kind] <= 0) {
    return false;
  } else {
    player.inventory[kind] -= 1;
  }
  player.hunger = Math.min(CFG.maxHunger, player.hunger + value);
  return true;
}
