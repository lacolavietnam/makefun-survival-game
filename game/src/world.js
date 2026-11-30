// Mosslight Hollow — the world: its seeded layout (trees, rocks, berry bushes, the
// clearing where the player wakes), the survival rules that run every tick, and the
// gather / build / eat verbs the player uses on it. Wolves live in threats.js and
// are driven from here.
import {
  BUILD, CAMPFIRE_LIGHT, DAY_LENGTH, GATHER, PLAYER, TORCH_LIGHT,
  WORLD_HEIGHT, WORLD_WIDTH, WOLF,
} from './config.js';
import { randomInt } from './random.js';
import { updateWolves } from './threats.js';
import { createPlayer, movePlayer } from './player.js';

export const EVENT_OVER = 1;
export const EVENT_GATHER = 2;
export const EVENT_BUILD = 4;
export const EVENT_HIT = 8;
export const EVENT_WOLF_DOWN = 16;
export const EVENT_DAY = 32;
export const EVENT_SWING = 64;

const NODE_TYPES = ['tree', 'rock', 'bush'];
const NODE_COUNT = { tree: 26, rock: 16, bush: 14 };

/** Distance between two points. */
export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Is it night right now (wolves out, firelight matters)? */
export function isNight(state) {
  return state.timeOfDay >= 0.66;
}

/** Is it dusk (the warning before night)? */
export function isDusk(state) {
  return state.timeOfDay >= 0.55 && state.timeOfDay < 0.66;
}

/** 0..1 daylight factor: 1 at noon, 0 in deep night. */
export function daylight(state) {
  const t = state.timeOfDay;
  if (t < 0.55) return 1 - 0.25 * (t / 0.55);
  if (t < 0.66) return 0.75 - (0.75 * (t - 0.55)) / 0.11;
  if (t < 0.92) return 0;
  return ((t - 0.92) / 0.08) * 0.75;
}

function scatterNodes(random, state) {
  state.nodes = [];
  for (const type of NODE_TYPES) {
    for (let i = 0; i < NODE_COUNT[type]; i += 1) {
      const margin = 90;
      const x = margin + random() * (WORLD_WIDTH - margin * 2);
      const y = margin + random() * (WORLD_HEIGHT - margin * 2);
      // Keep the waking clearing open so the first campfire has room.
      if (distance(x, y, WORLD_WIDTH / 2, WORLD_HEIGHT / 2) < 190) continue;
      const maxHits = type === 'bush' ? GATHER.bushHits : type === 'tree' ? GATHER.treeHits : GATHER.rockHits;
      state.nodes.push({ type, x, y, hits: maxHits, maxHits, active: true, respawn: 0, sway: random() * Math.PI * 2 });
    }
  }
}

function scatterFireflies(random, state) {
  state.fireflies = [];
  for (let i = 0; i < 26; i += 1) {
    state.fireflies.push({
      x: random() * WORLD_WIDTH,
      y: random() * WORLD_HEIGHT,
      phase: random() * Math.PI * 2,
      speed: 0.4 + random() * 0.8,
    });
  }
}

export function createWorld(random) {
  const state = {
    time: 0,
    day: 1,
    timeOfDay: 0.06,
    player: null,
    inventory: { wood: 0, stone: 0, berry: 0 },
    structures: [],
    nodes: [],
    wolves: [],
    particles: [],
    messages: [],
    fireflies: [],
    rain: 0,
    rainTimer: 0,
    spawnTimer: 0,
    stats: { gathered: 0, built: 0, wolvesDown: 0, daysSurvived: 0 },
    over: false,
    won: false,
  };

  function resetPlayer() {
    state.player = createPlayer(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
  }

  function reset() {
    state.time = 0;
    state.day = 1;
    state.timeOfDay = 0.06;
    state.inventory = { wood: 0, stone: 0, berry: 0 };
    state.structures = [];
    state.wolves = [];
    state.particles = [];
    state.messages = [];
    state.rain = 0;
    state.rainTimer = 0;
    state.spawnTimer = 0;
    state.stats = { gathered: 0, built: 0, wolvesDown: 0, daysSurvived: 0 };
    state.over = false;
    state.won = false;
    resetPlayer();
    scatterNodes(random, state);
    scatterFireflies(random, state);
    addMessage('Day 1 — gather wood and stone before dark.');
  }

  function addMessage(text) {
    state.messages.push({ text, life: 4 });
    if (state.messages.length > 3) state.messages.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 30,
        life: 0.5 + random() * 0.4,
        maxLife: 0.9,
        color,
        size: 2 + random() * 3,
      });
    }
  }

  /** The nearest active gather node inside reach, or null. */
  function nearestNode() {
    const p = state.player;
    let best = null;
    let bestDist = PLAYER.gatherRange;
    for (const node of state.nodes) {
      if (!node.active) continue;
      const d = distance(p.x, p.y, node.x, node.y);
      if (d < bestDist) {
        bestDist = d;
        best = node;
      }
    }
    return best;
  }

  function yieldNode(node) {
    const inv = state.inventory;
    if (node.type === 'tree') {
      inv.wood += GATHER.woodPerTree;
      burst(node.x, node.y - 20, '#8a6b3f', 12, 90);
      addMessage(`+${GATHER.woodPerTree} wood`);
    } else if (node.type === 'rock') {
      inv.stone += GATHER.stonePerRock;
      burst(node.x, node.y - 10, '#9aa0a8', 12, 90);
      addMessage(`+${GATHER.stonePerRock} stone`);
    } else {
      inv.berry += GATHER.berriesPerBush;
      burst(node.x, node.y - 8, '#d94f6b', 10, 70);
      addMessage(`+${GATHER.berriesPerBush} mossberries — press Q to eat`);
    }
    state.stats.gathered += 1;
    node.active = false;
    node.respawn = GATHER.nodeRespawn;
  }

  function tryGather(dt) {
    const p = state.player;
    p.gatherCooldown = Math.max(0, p.gatherCooldown - dt);
    const node = nearestNode();
    p.gatherTarget = node;
    if (!node || p.gatherCooldown > 0) return 0;
    p.gatherCooldown = 0.28;
    p.facing = node.x >= p.x ? 1 : -1;
    p.swing = PLAYER.swingTime;
    p.swingAngle = Math.atan2(node.y - p.y, node.x - p.x);
    node.hits -= 1;
    burst(node.x, node.y - 14, '#e8d9a0', 5, 60);
    if (node.hits <= 0) yieldNode(node);
    return EVENT_GATHER;
  }

  function tryAttack(targetX, targetY) {
    const p = state.player;
    if (p.attackCooldown > 0) return 0;
    p.attackCooldown = PLAYER.attackCooldown;
    p.swing = PLAYER.swingTime;
    p.swingAngle = Math.atan2(targetY - p.y, targetX - p.x);
    p.facing = targetX >= p.x ? 1 : -1;
    const range = state.player.hasSpear ? PLAYER.attackRange + 34 : PLAYER.attackRange;
    const damage = state.player.hasSpear ? 20 : 10;
    let events = EVENT_SWING;
    for (const wolf of state.wolves) {
      const d = distance(p.x, p.y, wolf.x, wolf.y);
      if (d > range + WOLF.radius) continue;
      const angleTo = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      let diff = Math.abs(angleTo - p.swingAngle);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.attackArc) continue;
      wolf.hp -= damage;
      wolf.flee = 0.8;
      burst(wolf.x, wolf.y, '#ff5a4e', 8, 120);
      events |= EVENT_HIT;
      if (wolf.hp <= 0) {
        wolf.dead = true;
        state.stats.wolvesDown += 1;
        addMessage('Wolf driven off!');
        events |= EVENT_WOLF_DOWN;
      }
    }
    return events;
  }

  function canAfford(cost) {
    return state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone;
  }

  function tryBuild(type) {
    const cost = BUILD[type];
    if (!cost || !canAfford(cost)) return 0;
    const p = state.player;
    if (type === 'spear') {
      if (p.hasSpear) return 0;
      state.inventory.wood -= cost.wood;
      state.inventory.stone -= cost.stone;
      p.hasSpear = true;
      state.stats.built += 1;
      addMessage('Spear crafted — longer reach, double damage');
      return EVENT_BUILD;
    }
    const px = p.x + p.facing * 44;
    const py = p.y + 30;
    state.inventory.wood -= cost.wood;
    state.inventory.stone -= cost.stone;
    state.structures.push({ type, x: px, y: py, lit: true, flicker: random() * Math.PI * 2 });
    state.stats.built += 1;
    if (type === 'campfire') addMessage('Campfire built — wolves keep their distance');
    if (type === 'torch') addMessage('Torch planted — a ring of light');
    if (type === 'shelter') addMessage('Shelter raised — rest here at night');
    burst(px, py - 10, '#ffb347', 14, 80);
    return EVENT_BUILD;
  }

  function tryEat() {
    const p = state.player;
    if (state.inventory.berry <= 0) return 0;
    if (p.hunger >= PLAYER.maxHunger && p.hp >= PLAYER.maxHealth) return 0;
    state.inventory.berry -= 1;
    p.hunger = Math.min(PLAYER.maxHunger, p.hunger + 25);
    p.hp = Math.min(PLAYER.maxHealth, p.hp + 5);
    burst(p.x, p.y - 10, '#d94f6b', 8, 60);
    addMessage('Ate a mossberry (+25 food)');
    return EVENT_GATHER;
  }

  /** Is `x, y` inside the light (and safety) of any lit fire? */
  function nearFire(x, y) {
    for (const s of state.structures) {
      if (!s.lit) continue;
      const radius = s.type === 'campfire' ? CAMPFIRE_LIGHT : s.type === 'torch' ? TORCH_LIGHT : 0;
      if (radius > 0 && distance(x, y, s.x, s.y) < radius * 0.62) return true;
    }
    return false;
  }

  function nearShelter(x, y) {
    for (const s of state.structures) {
      if (s.type === 'shelter' && distance(x, y, s.x, s.y) < 150) return true;
    }
    return false;
  }

  function spawnWolves(dt) {
    if (!isNight(state)) return;
    state.spawnTimer -= dt;
    if (state.spawnTimer > 0) return;
    const alive = state.wolves.filter((w) => !w.dead).length;
    const wanted = Math.min(WOLF.maxAlive, WOLF.spawnPerNight + (state.day - 1) * WOLF.spawnExtraPerDay);
    if (alive >= wanted) {
      state.spawnTimer = 4;
      return;
    }
    state.spawnTimer = 5 + random() * 4;
    const p = state.player;
    const angle = random() * Math.PI * 2;
    const dist = WOLF.spawnDistance + random() * WOLF.spawnSpread;
    const x = Math.max(40, Math.min(WORLD_WIDTH - 40, p.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(WORLD_HEIGHT - 40, p.y + Math.sin(angle) * dist));
    state.wolves.push({ x, y, hp: WOLF.health, state: 'stalk', cooldown: 0, flee: 0, dead: false, phase: random() * Math.PI * 2 });
    if (alive === 0) addMessage('Night falls — wolves are hunting!');
  }

  function step(dt, input, demo) {
    if (state.over) return 0;
    let events = 0;
    const p = state.player;
    state.time += dt;
    const before = state.timeOfDay;
    state.timeOfDay += dt / DAY_LENGTH;
    if (state.timeOfDay >= 1) {
      state.timeOfDay -= 1;
      state.day += 1;
      state.stats.daysSurvived = state.day - 1;
      addMessage(`Day ${state.day} — you survived the night!`);
      events |= EVENT_DAY;
    }
    if (before < 0.55 && state.timeOfDay >= 0.55) addMessage('Dusk — build a fire before dark.');
    if (before < 0.66 && state.timeOfDay >= 0.66) addMessage('Night — stay near the fire!');

    // Weather: rain comes and goes, and puts out nothing — but it dims the fireflies.
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      state.rainTimer = 14 + random() * 22;
      state.rain = state.rain > 0 ? 0 : (random() < 0.35 ? 1 : 0);
      if (state.rain > 0) addMessage('Rain — the hollow drips.');
    }

    // Movement, clamped to the hollow (player.js owns the walk itself).
    const mx = input.mx || 0;
    const my = input.my || 0;
    movePlayer(p, dt, mx, my);
    p.swing = Math.max(0, p.swing - dt);
    p.attackCooldown = Math.max(0, p.attackCooldown - dt);

    if (input.gather) events |= tryGather(dt);
    if (input.attack) events |= tryAttack(input.attackX ?? p.x + p.facing * 60, input.attackY ?? p.y);
    if (input.build) events |= tryBuild(input.build);
    if (input.eat) events |= tryEat();

    // Hunger drains; an empty belly eats health instead.
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrain * dt);
    if (p.hunger <= 0) {
      p.hp -= PLAYER.starveDamage * dt;
      if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) addMessage('Starving! Eat mossberries (Q).');
    }
    // Firelight and shelter mend the traveller.
    if ((nearFire(p.x, p.y) || nearShelter(p.x, p.y)) && p.hp < PLAYER.maxHealth) {
      p.hp = Math.min(PLAYER.maxHealth, p.hp + PLAYER.healNearFire * dt);
    }

    spawnWolves(dt);
    events |= updateWolves(state, dt, random, nearFire, nearShelter);
    state.wolves = state.wolves.filter((w) => !w.dead);

    // Nodes grow back; particles fade; messages expire.
    for (const node of state.nodes) {
      if (!node.active) {
        node.respawn -= dt;
        if (node.respawn <= 0) {
          node.active = true;
          node.hits = node.maxHits;
        }
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.life -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      if (pt.life <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.messages.length - 1; i >= 0; i -= 1) {
      state.messages[i].life -= dt;
      if (state.messages[i].life <= 0) state.messages.splice(i, 1);
    }
    for (const f of state.fireflies) {
      f.phase += dt * f.speed;
      f.x += Math.cos(f.phase) * 12 * dt;
      f.y += Math.sin(f.phase * 0.7) * 10 * dt;
    }

    if (p.hp <= 0) {
      p.hp = 0;
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, addMessage, burst, nearestNode, tryBuild, canAfford, nearFire, nearShelter };
}
