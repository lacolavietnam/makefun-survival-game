// Mosslight Hollow — balance sheet. Every number the rest of the game tunes by
// lives in this one file: the shape of a day, how fast hunger, thirst and the
// cold bite, what the wolves cost you, what the beacon takes to raise and
// what everything you build is worth.
export const STEP = 1 / 60;

export const WORLD_WIDTH = 2800;
export const WORLD_HEIGHT = 2000;
export const CLEARING = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2, radius: 210 };

// A day runs three minutes: gather in the light, brace at dusk, endure the dark.
// timeOfDay is a 0..1 dial that starts just after dawn.
export const DAY_SECONDS = 180;
export const DUSK_AT = 100 / DAY_SECONDS; // ~0.556 of the dial
export const NIGHT_AT = 120 / DAY_SECONDS; // ~0.667 of the dial
export const DAWN_AT = 168 / DAY_SECONDS; // light returns before the dial wraps

// The promise the title screen makes: endure this many nights and the hollow
// lets you walk out. The HUD draws one pip per night. The beacon is the other
// way out: raise it, light it, hold one night — and the rescue comes at dawn.
export const NIGHTS_TO_WIN = 7;

export const PLAYER = {
  radius: 15,
  walkSpeed: 216,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 100 / 230,
  starvePerSecond: 3,
  maxThirst: 100,
  thirstPerSecond: 100 / 165, // thirst bites faster than hunger
  parchPerSecond: 2.2, // health lost per second at zero thirst
  maxWarmth: 100,
  warmthPerNightSecond: 100 / 300, // the cold of a clear night, away from fire
  warmthRainExtra: 100 / 240, // rain and storm soak through everything
  warmthFogExtra: 100 / 600,
  warmthNearFire: 11, // warmth regained per second inside firelight
  warmthInSun: 1.5, // a clear day slowly thaws you
  chillPerSecond: 1.6, // health lost per second at zero warmth
  reach: 82, // how far away a node can be worked
  strikeRange: 78,
  strikeArc: 1.2,
  strikeCooldown: 0.36,
  swingSeconds: 0.22,
  workCooldown: 0.27,
  mendNearFire: 2.6, // health per second inside firelight or a shelter's lee
};

export const NODE_YIELD = {
  pine: { hits: 3, gives: 'wood', amount: 3, tint: '#a97c50' },
  rock: { hits: 3, gives: 'stone', amount: 3, tint: '#b9bec7' },
  bush: { hits: 2, gives: 'berry', amount: 2, tint: '#e5567a' },
  flax: { hits: 2, gives: 'fiber', amount: 2, tint: '#d8cf8e' },
  shroom: { hits: 1, gives: 'mushroom', amount: 2, tint: '#c9a2ff' },
  crystal: { hits: 3, gives: 'shard', amount: 2, tint: '#a8e6ff' },
};
export const NODE_RESPAWN_SECONDS = 50;

export const FOODS = {
  berry: { hunger: 24, health: 4, name: 'mossberry' },
  mushroom: { hunger: 14, health: 10, name: 'glowcap' },
  meat: { hunger: 44, health: 6, name: 'rabbit meat' },
  stew: { hunger: 62, health: 16, name: 'hearth stew' },
};
// Cooking happens at a lit campfire: one berry + one glowcap -> one stew.
export const STEW_COST = { berry: 1, mushroom: 1 };

// The signal beacon: raised from sparkshards and timber, lit with F at dusk.
// While it burns the pack comes harder — hold the night and help arrives.
export const BEACON = {
  shardsNeeded: 5, // quest step two counts these gathered
  lightRadius: 330,
  defencePackBonus: 3, // extra wolves the beacon's glare draws in
};
export const LIGHT_RADIUS = { campfire: 275, torch: 155, shelter: 0, beacon: 330 };
export const WOLF_SHY_RADIUS = 0.66; // wolves circle at this fraction of the light

export const WOLF = {
  radius: 15,
  health: 30,
  bite: 9,
  biteCooldown: 1.05,
  stalkSpeed: 60,
  chaseSpeed: 150,
  nightSpeedBonus: 12,
  speedPerNight: 3,
  fleeSeconds: 0.85,
};
export const ALPHA = {
  radius: 23,
  health: 95,
  bite: 16,
  chaseSpeed: 168,
  firstNight: 2, // the Ashmane comes out on night 2, then every other night
};
export const RABBIT = { radius: 9, health: 10, wanderSpeed: 42, fleeSpeed: 150, count: 5 };

// The Thornback: a tusked boar of the stone country. It owns the daylight the
// wolves lend the night — graze too close and it winds up and charges.
export const BOAR = {
  radius: 19,
  health: 46,
  ram: 12,
  ramCooldown: 1.4,
  wanderSpeed: 34,
  chargeSpeed: 268,
  windupSeconds: 0.65,
  chargeSeconds: 0.85,
  noticeRange: 235,
  count: 2,
  meat: 2, // a felled boar feeds the camp for days
};

export const WEATHER = {
  checkEvery: [13, 30], // seconds between weather rolls (min, max)
  rainChance: 0.3,
  fogChance: 0.2,
  stormChance: 0.12, // share of rain rolls that arrive as full storms
  fireflies: 30,
  wisps: 7,
};

export const HUNGER_WARNING = 30;
export const THIRST_WARNING = 32;
export const WARMTH_WARNING = 30;
export const GROWL_DISTANCE = 320;
export const GROWL_EVERY = 6;

export const BEST_KEY = 'mosslight-hollow-v3-best';
export const SAVE_KEY = 'mosslight-hollow-v3-save';
