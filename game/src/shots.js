// Emberwild — deterministic screenshot setups. A `?shot=` query picks a staged
// moment of the game (title, mid-day play, crafting at dusk, game over) so the
// screenshots the entry ships are reproducible from the same seed every time.
import { CFG } from './config.js';
import { createWolf } from './enemies.js';

export function readShotParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    shot: params.get('shot') || null,
    seed: params.get('seed') || 'emberwild-1',
  };
}

// Stage the game for a screenshot. Called once, right after the world is built
// and before the first frame, so the scene is fully settled when captured.
export function applyShot(game, shot) {
  const player = game.player;
  if (shot === 'start') {
    game.screen = 'title';
    return;
  }
  game.screen = 'playing';
  game.started = true;
  game.hideOverlay('title-screen');

  if (shot === 'play') {
    // Mid-morning on day 2, axe in hand, a wolf closing in from the treeline.
    game.day = 2;
    game.clock = CFG.dayLength * CFG.dayFraction * 0.35;
    player.inventory = { wood: 14, stone: 9, berry: 6, mushroom: 3, meat: 1, cookedMeat: 0 };
    player.hasAxe = true;
    player.health = 82;
    player.hunger = 64;
    player.x = game.world.width / 2 + 60;
    player.y = game.world.height / 2 + 40;
    player.angle = Math.PI / 4;
    game.wolves.push(Object.assign(createWolf(player.x + 210, player.y - 130), { state: 'hunt' }));
    game.wolves.push(Object.assign(createWolf(player.x - 260, player.y + 190), { state: 'prowl' }));
    game.score = 248;
    game.gathered = 31;
    game.wolvesSlain = 2;
    game.crafted = 1;
    return;
  }

  if (shot === 'craft') {
    // Dusk on day 3: a campfire lit, a shelter raised, the survivor cooking.
    game.day = 3;
    game.clock = CFG.dayLength * CFG.dayFraction * 0.96;
    player.inventory = { wood: 11, stone: 6, berry: 4, mushroom: 2, meat: 2, cookedMeat: 1 };
    player.hasAxe = true;
    player.torches = 1;
    player.health = 74;
    player.hunger = 52;
    player.x = game.world.width / 2 - 40;
    player.y = game.world.height / 2 + 90;
    player.angle = -Math.PI / 3;
    game.structures.push({ kind: 'campfire', x: player.x + 70, y: player.y - 30, lit: true, flame: 0, builtAtDay: 3 });
    game.structures.push({ kind: 'shelter', x: player.x - 110, y: player.y - 60, lit: false, flame: 0, builtAtDay: 2 });
    game.wolves.push(Object.assign(createWolf(player.x + 300, player.y + 160), { state: 'prowl' }));
    game.score = 512;
    game.gathered = 58;
    game.wolvesSlain = 3;
    game.crafted = 3;
    return;
  }

  if (shot === 'end') {
    // The run is over: four days survived, the tally on screen.
    game.day = 4;
    game.clock = CFG.dayLength * CFG.dayFraction * 0.4;
    player.health = 0;
    player.hunger = 8;
    player.inventory = { wood: 6, stone: 2, berry: 1, mushroom: 0, meat: 0, cookedMeat: 0 };
    game.score = 689;
    game.gathered = 74;
    game.wolvesSlain = 5;
    game.crafted = 4;
    game.endGame('A wolf caught you at dawn.');
    return;
  }
}
