// Mosslight Hollow — balance sheet. Every number the rest of the game tunes by
// lives in this one file: the shape of a day, how fast hunger bites, what the
// wolves cost you and what everything you build is worth.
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
// lets you walk out. The HUD draws one pip per night.
export const NIGHTS_TO_WIN = 7;

export const PLAYER = {
  radius: 15,
  walkSpeed: 216,
  maxHealth: 100,
  maxHunger: 100,
  hungerPerSecond: 100 / 230,
  starvePerSecond: 3,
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

export const LIGHT_RADIUS = { campfire: 275, torch: 155, shelter: 0 };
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

export const WEATHER = {
  checkEvery: [13, 30], // seconds between weather rolls (min, max)
  rainChance: 0.34,
  fireflies: 30,
  wisps: 7,
};

export const HUNGER_WARNING = 30;
export const GROWL_DISTANCE = 320;
export const GROWL_EVERY = 6;

export const BEST_KEY = 'mosslight-hollow-v2-best';
