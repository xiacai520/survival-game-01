// Emberwild — tuning constants. One place for every number the game balances on,
// so a balance pass touches this file and nothing else.
export const CFG = {
  // World
  worldWidth: 2600,
  worldHeight: 1900,
  tile: 48,
  viewWidth: 1280,
  viewHeight: 800,

  // Time: one full day is 150 s (95 s of daylight, 55 s of night).
  dayLength: 150,
  dayFraction: 0.63,

  // Player
  playerSpeed: 185,
  playerRadius: 16,
  maxHealth: 100,
  maxHunger: 100,
  // Hunger drains 100 points over about 5 minutes of play.
  hungerDrainPerSec: 0.34,
  starveDamagePerSec: 2.2,
  // Standing by a lit campfire slowly mends the survivor.
  fireHealPerSec: 1.6,
  fireWarmRadius: 150,
  // Sleeping in a shelter restores this much health and skips the night.
  sleepHeal: 35,

  // Gathering: an axe swing reaches this far and takes this long to recover.
  swingReach: 78,
  swingCooldown: 0.38,
  nodeHits: 3,
  woodPerTree: 3,
  stonePerRock: 3,
  berriesPerBush: 4,
  meatPerWolf: 2,

  // Wolves
  wolfHealth: 30,
  wolfSpeed: 132,
  wolfNightSpeed: 158,
  wolfDamage: 9,
  wolfAttackCooldown: 1.1,
  wolfSenseRadius: 300,
  wolfSpawnIntervalNight: 14,
  wolfSpawnIntervalDay: 45,

  // Crafting recipes: id -> { name, cost, description }.
  recipes: {
    campfire: {
      name: 'Campfire',
      cost: { wood: 5, stone: 3 },
      blurb: 'Light and warmth. Heals nearby, cooks meat.',
    },
    shelter: {
      name: 'Shelter',
      cost: { wood: 8, stone: 4 },
      blurb: 'Sleep here at night to skip to dawn.',
    },
    torch: {
      name: 'Torch',
      cost: { wood: 2 },
      blurb: 'A wider ring of light at night.',
    },
    stoneAxe: {
      name: 'Stone Axe',
      cost: { wood: 2, stone: 3 },
      blurb: 'Gather twice as fast, double the yield.',
    },
  },

  // Food values (hunger restored).
  foodValue: { berry: 12, mushroom: 9, meat: 14, cookedMeat: 42 },

  // Scoring.
  scorePerDay: 100,
  scorePerGather: 2,
  scorePerWolf: 25,
  scorePerCraft: 15,
  scorePerCook: 10,

  // Weather: rain comes and goes on this clock.
  rainChancePerSec: 0.004,
  rainMinDuration: 18,
  rainMaxDuration: 40,
};
