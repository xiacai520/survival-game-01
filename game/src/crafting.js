// Emberwild — crafting and building. Recipes turn gathered stock into the things
// that answer the night: a campfire, a shelter, a torch, a stone axe. Built
// structures live in the world and are drawn and used from there.
import { CFG } from './config.js';
import { addToInventory } from './player.js';

export function createStructures() {
  return [];
}

export function canAfford(player, recipeId) {
  const recipe = CFG.recipes[recipeId];
  if (!recipe) return false;
  return Object.entries(recipe.cost).every(
    ([key, amount]) => (player.inventory[key] || 0) >= amount,
  );
}

export function payCost(player, recipeId) {
  const recipe = CFG.recipes[recipeId];
  for (const [key, amount] of Object.entries(recipe.cost)) {
    player.inventory[key] -= amount;
  }
}

// Crafting that needs no place in the world: torch and stone axe.
export function craftItem(player, recipeId, onEvent) {
  if (recipeId === 'stoneAxe' && player.hasAxe) return { ok: false, reason: 'You already carry a stone axe.' };
  if (!canAfford(player, recipeId)) return { ok: false, reason: 'Not enough resources.' };
  payCost(player, recipeId);
  if (recipeId === 'stoneAxe') player.hasAxe = true;
  if (recipeId === 'torch') player.torches += 1;
  onEvent({ type: 'crafted', recipe: recipeId });
  return { ok: true };
}

// Campfire and shelter are placed in the world, a little ahead of the survivor.
export function placeStructure(player, structures, recipeId, onEvent) {
  if (!canAfford(player, recipeId)) return { ok: false, reason: 'Not enough resources.' };
  const angle = player.angle;
  const x = player.x + Math.cos(angle) * 64;
  const y = player.y + Math.sin(angle) * 64;
  payCost(player, recipeId);
  const structure = {
    kind: recipeId,
    x,
    y,
    lit: recipeId === 'campfire',
    flame: 0,
    builtAtDay: 0,
  };
  structures.push(structure);
  onEvent({ type: 'built', recipe: recipeId, x, y });
  return { ok: true, structure };
}

export function nearestStructure(structures, x, y, maxDist, kind = null) {
  let best = null;
  let bestDist = maxDist;
  for (const s of structures) {
    if (kind && s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

// Cook raw meat at a lit campfire. Returns a message for the HUD toast.
export function cookMeat(player, structures, onEvent) {
  const fire = nearestStructure(structures, player.x, player.y, 110, 'campfire');
  if (!fire) return { ok: false, reason: 'Stand by a lit campfire to cook.' };
  if ((player.inventory.meat || 0) <= 0) return { ok: false, reason: 'No raw meat to cook.' };
  player.inventory.meat -= 1;
  addToInventory(player, { cookedMeat: 1 });
  onEvent({ type: 'cooked', x: fire.x, y: fire.y });
  return { ok: true, reason: 'Cooked meat (+42 hunger).' };
}

// Sleeping in a shelter skips the rest of the night and mends the survivor.
export function sleepInShelter(player, structures, game, onEvent) {
  const shelter = nearestStructure(structures, player.x, player.y, 110, 'shelter');
  if (!shelter) return { ok: false, reason: 'Stand by your shelter to sleep.' };
  if (!game.isNight()) return { ok: false, reason: 'You can only sleep at night.' };
  player.health = Math.min(CFG.maxHealth, player.health + CFG.sleepHeal);
  player.hunger = Math.max(0, player.hunger - 12);
  game.skipToDawn();
  onEvent({ type: 'slept', x: shelter.x, y: shelter.y });
  return { ok: true, reason: 'You slept through the night. Dawn breaks.' };
}
