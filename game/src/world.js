// Mosslight Hollow — the world itself: the seeded layout of pines, boulders,
// berry bushes, flax, glowcaps and sparkshard crystals across five grounds;
// the day dial and the weather; the beacon quest chain; and the rules that
// run every tick — work, strike, build, cook, eat, drink, hunger, thirst,
// warmth, mending, and the long count of nights to endure.
import {
  BEACON, CLEARING, DAY_SECONDS, DAWN_AT, DUSK_AT, FOODS, LIGHT_RADIUS, NIGHT_AT,
  NIGHTS_TO_WIN, NODE_RESPAWN_SECONDS, NODE_YIELD, PLAYER, STEW_COST,
  WEATHER, WORLD_HEIGHT, WORLD_WIDTH, WOLF,
} from './config.js';
import { biomeAt, isWater, nearWater, NODE_DENSITY } from './biomes.js';
import { buildEntry, canAfford, payCost, alreadyCarries } from './crafting.js';
import { createPlayer, movePlayer } from './player.js';
import { createEffects, burst, dustPuff, ember, floater, questSparkle, addShake, updateEffects } from './effects.js';
import {
  createAmbient, directSpawns, distanceBetween, tendBoars, tendRabbits, updateAmbient, updateWolves,
} from './creatures.js';
import { advanceQuest, createQuest } from './quests.js';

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
export const EVENT_QUEST = 8192;
export const EVENT_DRINK = 16384;
export const EVENT_BEACON_LIT = 32768;
export const EVENT_THUNDER = 65536;
export const EVENT_RAM = 131072;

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

const NODE_TARGET = { pine: 42, rock: 24, bush: 18, flax: 16, shroom: 15, crystal: 11 };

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
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, mushroom: 0, meat: 0, stew: 0, shard: 0 },
    structures: [],
    nodes: [],
    wolves: [],
    rabbits: [],
    boars: [],
    ambient: null,
    effects,
    messages: [],
    weather: 'clear', // clear | rain | fog | storm
    rain: 0,
    fog: 0,
    lightning: 0, // 0..1 flash, decays fast; the renderer paints it
    lightningTimer: 7,
    weatherTimer: 16,
    spawnTimer: 3,
    rabbitTimer: 0,
    quest: createQuest(),
    stats: { gathered: 0, built: 0, cooked: 0, wolvesDown: 0, snared: 0, nightsSurvived: 0, shardsGathered: 0, boarsDown: 0 },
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
    state.inventory = { wood: 0, stone: 0, berry: 0, fiber: 0, mushroom: 0, meat: 0, stew: 0, shard: 0 };
    state.structures = [];
    state.wolves = [];
    state.rabbits = [];
    state.boars = [];
    state.messages = [];
    state.weather = 'clear';
    state.rain = 0;
    state.fog = 0;
    state.lightning = 0;
    state.lightningTimer = 7;
    state.weatherTimer = 16;
    state.spawnTimer = 3;
    state.rabbitTimer = 0;
    state.quest = createQuest();
    state.stats = { gathered: 0, built: 0, cooked: 0, wolvesDown: 0, snared: 0, nightsSurvived: 0, shardsGathered: 0, boarsDown: 0 };
    state.over = false;
    state.won = false;
    state.player = createPlayer();
    state.ambient = createAmbient(random);
    effects.particles = [];
    effects.floaters = [];
    effects.shake = 0;
    scatterNodes(random, state);
    addMessage('Day 1 — gather wood and stone before dark. Two ways out: 7 nights, or the beacon.');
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
    if (spec.gives === 'shard') state.stats.shardsGathered += spec.amount;
    burst(effects, random, node.x, node.y - 16, spec.tint, 13, 95);
    floater(effects, node.x, node.y - 44, `+${spec.amount} ${spec.gives}`, '#ffe9b0');
    if (node.type === 'bush') addMessage('Mossberries — press Q to eat, or cook them into stew (F at a fire)');
    if (node.type === 'shroom') addMessage('Glowcaps — eat for health, or cook with a berry into stew');
    if (node.type === 'crystal') addMessage(`Sparkshard! ${Math.min(state.stats.shardsGathered, BEACON.shardsNeeded)}/${BEACON.shardsNeeded} toward the beacon`);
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
    for (const boar of state.boars) {
      if (boar.dead || !inArc(boar)) continue;
      boar.hp -= damage;
      boar.mode = 'windup'; // a struck boar answers at once
      boar.windup = Math.min(boar.windup || 0.3, 0.3);
      burst(effects, random, boar.x, boar.y, '#c9a06a', 9, 110);
      floater(effects, boar.x, boar.y - 34, `-${damage}`, '#ffd9a0');
      events |= EVENT_HIT;
      if (boar.hp <= 0) {
        boar.dead = true;
        state.stats.boarsDown += 1;
        state.inventory.meat += 2;
        burst(effects, random, boar.x, boar.y, '#e8e2d2', 14, 95);
        floater(effects, boar.x, boar.y - 40, '+2 meat', '#ffe9b0');
        addMessage('The Thornback falls — two good cuts of meat');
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
      lit: id === 'campfire' || id === 'torch', // the beacon is raised dark; F lights it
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
    if (id === 'beacon') addMessage('The Signal Beacon stands! At dusk, stand close and press F to light it');
    burst(effects, random, px, py - 10, '#ffb347', 12, 75);
    return EVENT_BUILD;
  }

  /** The beacon nearest the traveller, lit or not, or null. */
  function beaconNear() {
    const p = state.player;
    return state.structures.find(
      (s) => s.type === 'beacon' && distanceBetween(p.x, p.y, s.x, s.y) < 150,
    ) ?? null;
  }

  /**
   * F at a beacon lights the signal. It can only be lit from dusk onward —
   * a flare in daylight calls nobody — and once lit it burns till dawn.
   */
  function tryLightBeacon() {
    const beacon = beaconNear();
    if (!beacon || beacon.lit) return 0;
    if (state.timeOfDay < DUSK_AT) {
      addMessage('Too bright to signal — light the beacon at dusk (F)');
      return 0;
    }
    beacon.lit = true;
    state.quest.beaconLitTonight = true;
    questSparkle(effects, random, beacon.x, beacon.y - 90);
    addShake(effects, 3);
    addMessage('THE BEACON BURNS! Hold the light till dawn — the pack is coming');
    return EVENT_BEACON_LIT;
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

  /** R at the pond's shore: cupped hands, cold water, a full skin again. */
  function tryDrink() {
    const p = state.player;
    if (p.thirst >= PLAYER.maxThirst - 1) return 0;
    if (!nearWater(p.x, p.y)) {
      if (p.thirst < 40) addMessage('No water here — the pond lies in the mire, south-west');
      return 0;
    }
    p.thirst = PLAYER.maxThirst;
    burst(effects, random, p.x, p.y - 6, '#7ec8ff', 12, 60, 220);
    floater(effects, p.x, p.y - 36, 'drank deep', '#a8dcff');
    addMessage('Cold pond water — thirst slaked');
    return EVENT_DRINK;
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

  /**
   * The sky's moods: clear, rain, fog, storm. Rain soaks warmth away; fog
   * closes the world in; a storm is rain with lightning for punctuation.
   */
  function rollWeather(dt) {
    // Fog thickens and thins toward its target; lightning just decays.
    const fogTarget = state.weather === 'fog' ? 0.85 : 0;
    state.fog += Math.max(-dt * 0.2, Math.min(dt * 0.2, fogTarget - state.fog));
    state.lightning = Math.max(0, state.lightning - dt * 5);
    if (state.weather === 'storm') {
      state.lightningTimer -= dt;
      if (state.lightningTimer <= 0) {
        state.lightningTimer = 4 + random() * 9;
        state.lightning = 1;
      }
    }
    state.weatherTimer -= dt;
    if (state.weatherTimer > 0) return;
    state.weatherTimer = WEATHER.checkEvery[0] + random() * (WEATHER.checkEvery[1] - WEATHER.checkEvery[0]);
    const roll = random();
    const next = state.weather === 'clear'
      ? (roll < WEATHER.rainChance ? (random() < WEATHER.stormChance ? 'storm' : 'rain')
        : roll < WEATHER.rainChance + WEATHER.fogChance ? 'fog' : 'clear')
      : (roll < 0.45 ? 'clear' : state.weather);
    if (next !== state.weather) {
      state.weather = next;
      state.rain = next === 'rain' || next === 'storm' ? 1 : 0;
      if (next === 'rain') addMessage('Rain — the hollow drips and glistens, and the cold soaks in');
      if (next === 'storm') addMessage('A storm breaks over the hollow!');
      if (next === 'fog') addMessage('Fog — the trees close in and the world shrinks');
      if (next === 'clear' && state.timeOfDay < NIGHT_AT) addMessage('The sky clears over the hollow');
    }
  }

  /** Hunger, thirst and warmth: three slow clocks, each with teeth at zero. */
  function tendNeeds(dt) {
    const p = state.player;
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerPerSecond * dt * (1 + (state.day - 1) * 0.04));
    p.thirst = Math.max(0, p.thirst - PLAYER.thirstPerSecond * dt);
    // Warmth: the night, the wet and the fog all pull it down; firelight and
    // a shelter's lee push back hard; a clear day thaws a little.
    const wet = state.weather === 'rain' || state.weather === 'storm';
    let warmthRate = 0;
    if (playerNearFire(state)) warmthRate += PLAYER.warmthNearFire;
    else if (state.structures.some((s) => s.type === 'shelter' && distanceBetween(p.x, p.y, s.x, s.y) < 140)) {
      warmthRate += PLAYER.warmthNearFire * 0.55;
    } else {
      if (isNight(state) || state.timeOfDay >= DUSK_AT) warmthRate -= PLAYER.warmthPerNightSecond;
      if (wet) warmthRate -= PLAYER.warmthRainExtra;
      if (state.weather === 'fog') warmthRate -= PLAYER.warmthFogExtra;
      if (!isNight(state) && !wet && state.weather === 'clear') warmthRate += PLAYER.warmthInSun;
    }
    p.warmth = Math.max(0, Math.min(PLAYER.maxWarmth, p.warmth + warmthRate * dt));
    const halfSecondTick = Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starvePerSecond * dt;
      if (halfSecondTick) addMessage('Starving! Eat something (Q)');
    }
    if (p.thirst <= 0) {
      p.hp -= PLAYER.parchPerSecond * dt;
      if (halfSecondTick) addMessage('Parched! Drink at the pond (R)');
    }
    if (p.warmth <= 0) {
      p.hp -= PLAYER.chillPerSecond * dt;
      if (halfSecondTick) addMessage('Freezing! Get to a fire');
    }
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
      // A beacon that burned at midnight and still burns at dawn was held.
      if (state.quest.beaconLitTonight) {
        state.quest.signalHeld = true;
        state.quest.rescued = true;
        state.won = true;
        addMessage('Dawn — and on the ridge, lights answering yours. Rescue!');
        return EVENT_WIN | EVENT_QUEST;
      }
      if (state.day > NIGHTS_TO_WIN) {
        state.won = true;
        addMessage('Dawn of the eighth day — you walk out of the hollow!');
        return EVENT_WIN;
      }
      addMessage(`Day ${state.day} — night ${state.day - 1} of ${NIGHTS_TO_WIN} endured. The hollow remembers (saved)`);
      events |= EVENT_DAY;
    }
    if (before < DUSK_AT && state.timeOfDay >= DUSK_AT) addMessage('Dusk — raise a fire before dark (B)');
    if (before < NIGHT_AT && state.timeOfDay >= NIGHT_AT) {
      addMessage('Night falls — stay in the firelight');
      events |= EVENT_HOWL;
    }

    rollWeather(dt);

    movePlayer(p, dt, input.mx || 0, input.my || 0);
    // Heel-dust: a soft puff every few steps while honestly walking.
    if (p.moving && p.stepCycle > 52) {
      p.stepCycle = 0;
      dustPuff(effects, random, p.x, p.y + 10);
    }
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
    if (input.cook) events |= (beaconNear() && !beaconNear().lit ? tryLightBeacon() : tryCook());
    if (input.eat) events |= tryEat();
    if (input.drink) events |= tryDrink();

    tendNeeds(dt);
    // Firelight and a shelter's lee mend the traveller.
    const mending = playerNearFire(state)
      || state.structures.some((s) => s.type === 'shelter' && distanceBetween(p.x, p.y, s.x, s.y) < 140);
    if (mending && p.hp < PLAYER.maxHealth) {
      p.hp = Math.min(PLAYER.maxHealth, p.hp + PLAYER.mendNearFire * dt);
    }

    directSpawns(state, dt, random);
    tendRabbits(state, dt, random);
    if (tendBoars(state, dt, random)) {
      events |= EVENT_RAM;
      addShake(effects, 6);
    }
    const outcome = updateWolves(state, dt);
    if (outcome.bitten) {
      events |= EVENT_BITE;
      addShake(effects, 5);
    }
    state.wolves = state.wolves.filter((w) => !w.dead);
    state.boars = state.boars.filter((b) => !b.dead);
    tendSnares();

    // The quest chain re-reads the world; a closed step is celebrated.
    const closed = advanceQuest(state);
    if (closed) {
      events |= EVENT_QUEST;
      questSparkle(effects, random, p.x, p.y - 20);
      addMessage(`Errand done — ${closed.title}. ${state.quest.stepIndex >= 4 ? 'The chain is complete!' : 'The way out draws closer'}`);
    }

    // Fires breathe out embers; the lit beacon breathes more, and higher.
    for (const s of state.structures) {
      if (s.lit && random() < dt * 7) ember(effects, random, s.x, s.y - 12);
      if (s.type === 'beacon' && s.lit && random() < dt * 10) ember(effects, random, s.x, s.y - 118);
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
