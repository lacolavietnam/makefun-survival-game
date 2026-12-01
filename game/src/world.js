// Mosslight Hollow — the world itself: the seeded layout of pines, boulders,
// berry bushes, flax and glowcaps across five grounds; the day dial and the
// weather; and the rules that run every tick — work, strike, build, cook,
// eat, hunger, mending, and the long count of nights to endure.
import {
  CLEARING, DAY_SECONDS, DAWN_AT, DUSK_AT, FOODS, LIGHT_RADIUS, NIGHT_AT,
  NIGHTS_TO_WIN, NODE_RESPAWN_SECONDS, NODE_YIELD, PLAYER, STEW_COST,
  WEATHER, WORLD_HEIGHT, WORLD_WIDTH, WOLF,
} from './config.js';
import { biomeAt, isWater, NODE_DENSITY } from './biomes.js';
import { buildEntry, canAfford, payCost, alreadyCarries } from './crafting.js';
import { createPlayer, movePlayer } from './player.js';
import { createEffects, burst, ember, floater, addShake, updateEffects } from './effects.js';
import {
  createAmbient, directSpawns, distanceBetween, tendRabbits, updateAmbient, updateWolves,
} from './creatures.js';

export const EVENT_OVER = 1;
export const EVENT_GATHER = 2;
export const EVENT_BUILD = 4;
export const EVENT_HIT = 8;
export const EVENT_WOLF_DOWN = 16;
export const EVENT_DAY = 32;
export const EVENT_SWING = 64;
export const EVENT_BITE = 128;
export const EVENT_COOK = 256;
export const EVENT_HOWL = 512;
export const EVENT_WIN = 1024;
export const EVENT_SNARE = 2048;
export const EVENT_EAT = 4096;

export function isNight(state) {
  return state.timeOfDay >= NIGHT_AT;
}

export function isDusk(state) {
  return state.timeOfDay >= DUSK_AT && state.timeOfDay < NIGHT_AT;
}

/** 0..1 daylight: full in the morning, gone in deep night, back before dawn. */
export function daylightFactor(state) {
  const t = state.timeOfDay;
  if (t < DUSK_AT) return 1 - 0.22 * (t / DUSK_AT);
  if (t < NIGHT_AT) return 0.78 - 0.78 * ((t - DUSK_AT) / (NIGHT_AT - DUSK_AT));
  if (t < DAWN_AT) return 0;
  return ((t - DAWN_AT) / (1 - DAWN_AT)) * 0.8;
}

/** The light radius covering a point from lit structures, or 0 in the dark. */
export function lightRadiusAt(state, x, y) {
  let best = 0;
  for (const s of state.structures) {
    if (!s.lit) continue;
    const radius = LIGHT_RADIUS[s.type] ?? 0;
    if (radius > 0 && distanceBetween(x, y, s.x, s.y) < radius) best = Math.max(best, radius);
  }
  return best;
}

export function playerNearFire(state) {
  const p = state.player;
  return state.structures.some(
    (s) => s.lit && (LIGHT_RADIUS[s.type] ?? 0) > 0 && distanceBetween(p.x, p.y, s.x, s.y) < (LIGHT_RADIUS[s.type] ?? 0) * 0.62,
  );
}

const NODE_TARGET = { pine: 42, rock: 24, bush: 18, flax: 16, shroom: 15 };

/**
 * Grow the hollow: scatter each node kind where its biome density says it
 * thrives, clear of the waking clearing, out of the pond, and not on top of
 * a neighbour.
 */
function scatterNodes(random, state) {
  state.nodes = [];
  for (const [type, target] of Object.entries(NODE_TARGET)) {
    let placed = 0;
    let guard = 0;
    while (placed < target && guard < target * 60) {
      guard += 1;
      const x = 80 + random() * (WORLD_WIDTH - 160);
      const y = 80 + random() * (WORLD_HEIGHT - 160);
      if (distanceBetween(x, y, CLEARING.x, CLEARING.y) < CLEARING.radius) continue;
      if (isWater(x, y)) continue;
      const weight = NODE_DENSITY[type][biomeAt(x, y)] ?? 0.5;
      if (random() > weight / 2.4) continue;
      if (state.nodes.some((n) => distanceBetween(x, y, n.x, n.y) < 52)) continue;
      const spec = NODE_YIELD[type];
      state.nodes.push({
        type, x, y,
        hits: spec.hits, maxHits: spec.hits,
        active: true, respawn: 0,
        sway: random() * Math.PI * 2,
        scale: 0.85 + random() * 0.4,
      });
      placed += 1;
    }
  }
}

export function createWorld(random) {
  const effects = createEffects();
  const state = {
    time: 0,
    day: 1,
    timeOfDay: 0.05,
    player: null,
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, mushroom: 0, meat: 0, stew: 0 },
    structures: [],
    nodes: [],
    wolves: [],
    rabbits: [],
    ambient: null,
    effects,
    messages: [],
    rain: 0,
    weatherTimer: 16,
    spawnTimer: 3,
    rabbitTimer: 0,
    stats: { gathered: 0, built: 0, cooked: 0, wolvesDown: 0, snared: 0, nightsSurvived: 0 },
    over: false,
    won: false,
  };

  function addMessage(text, life = 3.6) {
    state.messages.push({ text, life });
    if (state.messages.length > 3) state.messages.shift();
  }

  function reset() {
    state.time = 0;
    state.day = 1;
    state.timeOfDay = 0.05;
    state.inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, mushroom: 0, meat: 0, stew: 0 };
    state.structures = [];
    state.wolves = [];
    state.rabbits = [];
    state.messages = [];
    state.rain = 0;
    state.weatherTimer = 16;
    state.spawnTimer = 3;
    state.rabbitTimer = 0;
    state.stats = { gathered: 0, built: 0, cooked: 0, wolvesDown: 0, snared: 0, nightsSurvived: 0 };
    state.over = false;
    state.won = false;
    state.player = createPlayer();
    state.ambient = createAmbient(random);
    effects.particles = [];
    effects.floaters = [];
    effects.shake = 0;
    scatterNodes(random, state);
    addMessage('Day 1 — gather wood and stone before dark. Endure 7 nights.');
  }

  /** The nearest workable node inside reach, or null. */
  function nearestNode() {
    const p = state.player;
    let best = null;
    let bestDist = PLAYER.reach;
    for (const node of state.nodes) {
      if (!node.active) continue;
      const d = distanceBetween(p.x, p.y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function yieldNode(node) {
    const spec = NODE_YIELD[node.type];
    state.inventory[spec.gives] += spec.amount;
    state.stats.gathered += 1;
    burst(effects, random, node.x, node.y - 16, spec.tint, 13, 95);
    floater(effects, node.x, node.y - 44, `+${spec.amount} ${spec.gives}`, '#ffe9b0');
    if (node.type === 'bush') addMessage('Mossberries — press Q to eat, or cook them into stew (F at a fire)');
    if (node.type === 'shroom') addMessage('Glowcaps — eat for health, or cook with a berry into stew');
    node.active = false;
    node.respawn = NODE_RESPAWN_SECONDS;
    node.hits = node.maxHits;
  }

  function tryWork(dt) {
    const p = state.player;
    const node = nearestNode();
    p.workTarget = node;
    if (!node) {
      p.workProgress = 0;
      return 0;
    }
    p.workProgress = 1 - node.hits / node.maxHits;
    if (p.workCooldown > 0) return 0;
    p.workCooldown = PLAYER.workCooldown;
    p.facing = node.x >= p.x ? 1 : -1;
    p.swing = PLAYER.swingSeconds;
    p.swingAngle = Math.atan2(node.y - p.y, node.x - p.x);
    node.hits -= p.hasAxe ? 2 : 1;
    burst(effects, random, node.x, node.y - 14, '#e8d9a0', 5, 62);
    if (node.hits <= 0) yieldNode(node);
    return EVENT_GATHER;
  }

  function tryStrike(targetX, targetY) {
    const p = state.player;
    if (p.strikeCooldown > 0) return 0;
    p.strikeCooldown = PLAYER.strikeCooldown;
    p.swing = PLAYER.swingSeconds;
    p.swingAngle = Math.atan2(targetY - p.y, targetX - p.x);
    p.facing = targetX >= p.x ? 1 : -1;
    const range = (p.hasSpear ? PLAYER.strikeRange + 36 : PLAYER.strikeRange);
    const damage = p.hasSpear ? 20 : 10;
    let events = EVENT_SWING;
    const inArc = (c) => {
      const d = distanceBetween(p.x, p.y, c.x, c.y);
      if (d > range + (c.radius ?? 12)) return false;
      const angleTo = Math.atan2(c.y - p.y, c.x - p.x);
      let diff = Math.abs(angleTo - p.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      return diff <= PLAYER.strikeArc;
    };
    for (const wolf of state.wolves) {
      if (wolf.dead || !inArc(wolf)) continue;
      wolf.hp -= damage;
      wolf.flee = WOLF.fleeSeconds;
      burst(effects, random, wolf.x, wolf.y, '#ff5a4e', 9, 125);
      floater(effects, wolf.x, wolf.y - 30, `-${damage}`, '#ff9a8a');
      events |= EVENT_HIT;
      if (wolf.hp <= 0) {
        wolf.dead = true;
        state.stats.wolvesDown += 1;
        addMessage(wolf.kind === 'alpha' ? 'The Ashmane falls! The hollow breathes again.' : 'Wolf driven off!');
        events |= EVENT_WOLF_DOWN;
      }
    }
    for (const rabbit of state.rabbits) {
      if (rabbit.dead || !inArc({ ...rabbit, radius: 12 })) continue;
      rabbit.dead = true;
      state.inventory.meat += 1;
      burst(effects, random, rabbit.x, rabbit.y, '#e8e2d2', 8, 80);
      floater(effects, rabbit.x, rabbit.y - 22, '+1 meat', '#ffe9b0');
      addMessage('Rabbit caught — meat for the pot');
      events |= EVENT_HIT;
    }
    return events;
  }

  function tryBuild(id) {
    const entry = buildEntry(id);
    if (!entry || !canAfford(state.inventory, entry.cost)) return 0;
    const p = state.player;
    if (entry.kind === 'craft') {
      if (alreadyCarries(p, id)) return 0;
      payCost(state.inventory, entry.cost);
      if (id === 'spear') p.hasSpear = true;
      if (id === 'axe') p.hasAxe = true;
      state.stats.built += 1;
      addMessage(`${entry.label} made — ${entry.hint}`);
      burst(effects, random, p.x, p.y - 12, '#ffe9b0', 10, 70);
      return EVENT_BUILD;
    }
    const px = p.x + p.facing * 46;
    const py = p.y + 26;
    if (isWater(px, py)) {
      addMessage('Too wet to build there');
      return 0;
    }
    payCost(state.inventory, entry.cost);
    state.structures.push({
      type: id, x: px, y: py,
      lit: id === 'campfire' || id === 'torch',
      flicker: random() * Math.PI * 2,
      armed: id === 'snare',
      hasMeat: false,
    });
    state.stats.built += 1;
    if (id === 'campfire') addMessage('Campfire raised — its light is a wall to wolves');
    if (id === 'torch') addMessage('Torch planted — a ring of light');
    if (id === 'fence') addMessage('Stone fence — the pack cannot pass');
    if (id === 'shelter') addMessage('Shelter raised — mend in its lee');
    if (id === 'snare') addMessage('Snare set — rabbits beware');
    burst(effects, random, px, py - 10, '#ffb347', 12, 75);
    return EVENT_BUILD;
  }

  function tryCook() {
    const p = state.player;
    const atFire = state.structures.some(
      (s) => s.type === 'campfire' && s.lit && distanceBetween(p.x, p.y, s.x, s.y) < 130,
    );
    if (!atFire) return 0;
    if (!canAfford(state.inventory, STEW_COST)) {
      addMessage('Stew needs 1 berry + 1 glowcap, cooked at the fire (F)');
      return 0;
    }
    payCost(state.inventory, STEW_COST);
    state.inventory.stew += 1;
    state.stats.cooked += 1;
    burst(effects, random, p.x, p.y - 14, '#ffb37a', 10, 55);
    floater(effects, p.x, p.y - 36, '+1 stew', '#ffd9a0');
    addMessage('Hearth stew cooked — the best meal in the hollow');
    return EVENT_COOK;
  }

  function tryEat() {
    const p = state.player;
    if (p.hunger >= PLAYER.maxHunger - 1 && p.hp >= PLAYER.maxHealth - 1) return 0;
    for (const food of ['stew', 'meat', 'berry', 'mushroom']) {
      if (state.inventory[food] <= 0) continue;
      const spec = FOODS[food];
      state.inventory[food] -= 1;
      p.hunger = Math.min(PLAYER.maxHunger, p.hunger + spec.hunger);
      p.hp = Math.min(PLAYER.maxHealth, p.hp + spec.health);
      burst(effects, random, p.x, p.y - 10, '#e5567a', 7, 55);
      floater(effects, p.x, p.y - 34, `${spec.name} +${spec.hunger}`, '#b7f0a0');
      return EVENT_EAT;
    }
    return 0;
  }

  /** Sleeping meat in a sprung snare is gathered by walking up to it. */
  function tendSnares() {
    const p = state.player;
    for (let i = state.structures.length - 1; i >= 0; i -= 1) {
      const s = state.structures[i];
      if (s.type === 'snare' && s.hasMeat && distanceBetween(p.x, p.y, s.x, s.y) < 58) {
        state.structures.splice(i, 1);
        state.inventory.meat += 1;
        floater(effects, s.x, s.y - 26, '+1 meat (snare)', '#ffe9b0');
        addMessage('The snare caught a rabbit!');
      }
    }
  }

  function rollWeather(dt) {
    state.weatherTimer -= dt;
    if (state.weatherTimer > 0) return;
    state.weatherTimer = WEATHER.checkEvery[0] + random() * (WEATHER.checkEvery[1] - WEATHER.checkEvery[0]);
    const raining = state.rain > 0;
    state.rain = raining ? 0 : (random() < WEATHER.rainChance ? 1 : 0);
    if (state.rain > 0) addMessage('Rain — the hollow drips and glistens');
  }

  function step(dt, input, demo = false) {
    if (state.over || state.won) return 0;
    let events = 0;
    const p = state.player;
    state.time += dt;
    const before = state.timeOfDay;
    state.timeOfDay += dt / DAY_SECONDS;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      state.stats.nightsSurvived = state.day - 1;
      if (state.day > NIGHTS_TO_WIN) {
        state.won = true;
        addMessage('Dawn of the eighth day — you walk out of the hollow!');
        return EVENT_WIN;
      }
      addMessage(`Day ${state.day} — night ${state.day - 1} of ${NIGHTS_TO_WIN} endured`);
      events |= EVENT_DAY;
    }
    if (before < DUSK_AT && state.timeOfDay >= DUSK_AT) addMessage('Dusk — raise a fire before dark (B)');
    if (before < NIGHT_AT && state.timeOfDay >= NIGHT_AT) {
      addMessage('Night falls — stay in the firelight');
      events |= EVENT_HOWL;
    }

    rollWeather(dt);

    movePlayer(p, dt, input.mx || 0, input.my || 0);
    p.swing = Math.max(0, p.swing - dt);
    p.strikeCooldown = Math.max(0, p.strikeCooldown - dt);
    p.workCooldown = Math.max(0, p.workCooldown - dt);
    p.hurtFlash = Math.max(0, p.hurtFlash - dt);

    if (input.work) events |= tryWork(dt);
    else {
      p.workTarget = nearestNode();
      p.workProgress = 0;
    }
    if (input.strike) events |= tryStrike(input.strikeX ?? p.x + p.facing * 60, input.strikeY ?? p.y);
    if (input.build) events |= tryBuild(input.build);
    if (input.cook) events |= tryCook();
    if (input.eat) events |= tryEat();

    // Hunger always drains; an empty belly starts on health instead.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt * (1 + (state.day - 1) * 0.04));
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starvePerSecond * dt;
      if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) addMessage('Starving! Eat something (Q)');
    }
    // Firelight and a shelter's lee mend the traveller.
    const mending = playerNearFire(state)
      || state.structures.some((s) => s.type === 'shelter' && distanceBetween(p.x, p.y, s.x, s.y) < 140);
    if (mending && p.hp < PLAYER.maxHealth) {
      p.hp = Math.min(PLAYER.maxHealth, p.hp + PLAYER.mendNearFire * dt);
    }

    directSpawns(state, dt, random);
    tendRabbits(state, dt, random);
    const outcome = updateWolves(state, dt);
    if (outcome.bitten) {
      events |= EVENT_BITE;
      addShake(effects, 5);
    }
    state.wolves = state.wolves.filter((w) => !w.dead);
    tendSnares();

    // Fires breathe out embers.
    for (const s of state.structures) {
      if (s.lit && random() < dt * 7) ember(effects, random, s.x, s.y - 12);
    }
    for (const node of state.nodes) {
      if (!node.active) {
        node.respawn -= dt;
        if (node.respawn <= 0) {
          node.active = true;
          node.hits = node.maxHits;
        }
      }
    }
    for (let i = state.messages.length - 1; i >= 0; i -= 1) {
      state.messages[i].life -= dt;
      if (state.messages[i].life <= 0) state.messages.splice(i, 1);
    }
    updateAmbient(state.ambient, dt);
    updateEffects(effects, dt, random);
    void demo;

    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, addMessage, nearestNode };
}
