// Mosslight Hollow — every tunable number lives here, so balancing never means
// hunting through the world, player or render code.
export const STEP = 1 / 60;
export const WORLD_WIDTH = 2600;
export const WORLD_HEIGHT = 1900;
export const VIEW_WIDTH = 1280;
export const VIEW_HEIGHT = 720;

// One full day lasts two minutes of play: 100 s of daylight, 20 s of dusk warning,
// then a 60 s night when the wolves come out. timeOfDay runs 0..1 from dawn.
export const DAY_LENGTH = 180;
export const DAYLIGHT_END = 100 / DAY_LENGTH;
export const DUSK_END = 120 / DAY_LENGTH;

export const PLAYER = {
  radius: 16,
  speed: 210,
  maxHealth: 100,
  maxHunger: 100,
  hungerDrain: 100 / 240,
  starveDamage: 2.5,
  gatherRange: 78,
  attackRange: 74,
  attackArc: 1.15,
  attackCooldown: 0.38,
  swingTime: 0.22,
  healNearFire: 2.2,
};

export const GATHER = {
  treeHits: 3,
  rockHits: 3,
  bushHits: 2,
  woodPerTree: 3,
  stonePerRock: 3,
  berriesPerBush: 2,
  nodeRespawn: 45,
};

// What each buildable costs and what it does once it stands.
export const BUILD = {
  campfire: { wood: 5, stone: 3, label: 'Campfire', hint: 'keeps wolves back, heals nearby' },
  torch: { wood: 2, stone: 0, label: 'Torch', hint: 'a ring of light that wolves avoid' },
  shelter: { wood: 8, stone: 4, label: 'Shelter', hint: 'sleep through the night safely' },
  spear: { wood: 3, stone: 2, label: 'Spear', hint: 'longer reach, double damage' },
};
export const CAMPFIRE_LIGHT = 260;
export const TORCH_LIGHT = 150;
export const WOLF_REPEL_RADIUS = 190;

export const WOLF = {
  radius: 15,
  speed: 132,
  nightSpeed: 158,
  health: 30,
  damage: 9,
  attackCooldown: 1.1,
  spawnPerNight: 3,
  spawnExtraPerDay: 1,
  maxAlive: 6,
  spawnDistance: 620,
  spawnSpread: 200,
};

// Below this hunger the HUD warns the player and the hint suggests eating.
export const HUNGER_WARNING = 30;

// How far a wolf must be before the night drone growls again (seconds between growls).
export const GROWL_INTERVAL = 6;
export const GROWL_DISTANCE = 300;

export const WEATHER = {
  rainChancePerSecond: 0.012,
  rainDuration: 18,
  fireflyCount: 26,
};

export const BEST_KEY = 'mosslight-hollow-best-days';
