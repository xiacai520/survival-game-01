// Emberwild — the island. Generates terrain patches, water, and every gatherable
// node from a seed, and answers questions about what stands where.
import { CFG } from './config.js';

export const NODE_KINDS = ['tree', 'rock', 'bush', 'mushroom'];

export function generateWorld(seedText, rng) {
  const { worldWidth: W, worldHeight: H } = CFG;
  const world = {
    seed: seedText,
    width: W,
    height: H,
    // Soft terrain patches: dirt clearings, meadows, sandy shore around the pond.
    patches: [],
    pond: { x: W * 0.78, y: H * 0.24, rx: 210, ry: 150 },
    nodes: [],
    flowers: [],
    grassTufts: [],
  };

  for (let i = 0; i < 26; i++) {
    world.patches.push({
      x: rng.range(0, W),
      y: rng.range(0, H),
      r: rng.range(70, 220),
      kind: rng.pick(['dirt', 'meadow', 'sand']),
    });
  }
  for (let i = 0; i < 240; i++) {
    world.flowers.push({
      x: rng.range(30, W - 30),
      y: rng.range(30, H - 30),
      color: rng.pick(['#e8e36a', '#e87a9a', '#f2f2f2', '#c99df2']),
      size: rng.range(2, 4),
    });
  }
  for (let i = 0; i < 420; i++) {
    world.grassTufts.push({
      x: rng.range(20, W - 20),
      y: rng.range(20, H - 20),
      lean: rng.range(-0.4, 0.4),
      tall: rng.range(5, 11),
    });
  }

  const placed = [];
  function farEnough(x, y, minDist) {
    if (Math.hypot(x - W / 2, y - H / 2) < 120) return false; // keep the spawn clearing open
    if (inPond(world, x, y, 40)) return false;
    for (const p of placed) {
      if (Math.hypot(p.x - x, p.y - y) < minDist) return false;
    }
    return true;
  }
  function scatter(kind, count, minDist) {
    let guard = 0;
    let made = 0;
    while (made < count && guard < count * 40) {
      guard++;
      const x = rng.range(60, W - 60);
      const y = rng.range(60, H - 60);
      if (!farEnough(x, y, minDist)) continue;
      placed.push({ x, y });
      world.nodes.push({ kind, x, y, hits: CFG.nodeHits, maxHits: CFG.nodeHits, wobble: 0 });
      made++;
    }
  }
  scatter('tree', 64, 62);
  scatter('rock', 34, 70);
  scatter('bush', 26, 78);
  scatter('mushroom', 18, 64);
  return world;
}

export function inPond(world, x, y, pad = 0) {
  const dx = (x - world.pond.x) / (world.pond.rx + pad);
  const dy = (y - world.pond.y) / (world.pond.ry + pad);
  return dx * dx + dy * dy < 1;
}

export function nodeYield(kind) {
  if (kind === 'tree') return { wood: CFG.woodPerTree };
  if (kind === 'rock') return { stone: CFG.stonePerRock };
  if (kind === 'bush') return { berry: CFG.berriesPerBush };
  return { mushroom: 2 };
}

// The nearest node of any kind within reach of (x, y), preferring the one most
// nearly in the facing direction.
export function nearestNodeInReach(world, x, y, reach, facingAngle) {
  let best = null;
  let bestScore = Infinity;
  for (const node of world.nodes) {
    const dx = node.x - x;
    const dy = node.y - y;
    const dist = Math.hypot(dx, dy);
    if (dist > reach + 14) continue;
    let anglePenalty = 0;
    if (facingAngle !== null && dist > 4) {
      const ang = Math.atan2(dy, dx);
      let diff = Math.abs(ang - facingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      anglePenalty = diff * 30;
    }
    const score = dist + anglePenalty;
    if (score < bestScore) {
      bestScore = score;
      best = node;
    }
  }
  return best;
}

export function removeNode(world, node) {
  const i = world.nodes.indexOf(node);
  if (i >= 0) world.nodes.splice(i, 1);
}
