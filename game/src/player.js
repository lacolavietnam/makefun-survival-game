// Mosslight Hollow — the traveller: their body (health, hunger, thirst,
// warmth, tools), how they move through the hollow, and the one line of
// advice the HUD offers for the exact spot they are standing in.
import {
  CLEARING, HUNGER_WARNING, NIGHT_AT, PLAYER, THIRST_WARNING, WARMTH_WARNING,
  WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { isWater, nearWater } from './biomes.js';

/** A fresh traveller, waking on the moss of the clearing with empty hands. */
export function createPlayer() {
  return {
    x: CLEARING.x,
    y: CLEARING.y + 30,
    hp: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    thirst: PLAYER.maxThirst,
    warmth: PLAYER.maxWarmth,
    facing: 1,
    moving: false,
    walkCycle: 0,
    stepCycle: 0,
    swing: 0,
    swingAngle: 0,
    strikeCooldown: 0,
    workCooldown: 0,
    workTarget: null,
    workProgress: 0,
    hurtFlash: 0,
    hasSpear: false,
    hasAxe: false,
  };
}

/**
 * How fast the traveller actually moves: a parched or frozen body drags.
 * The world reads this so hunger is not the only need with teeth.
 */
export function moveFactor(player) {
  let factor = 1;
  if (player.thirst <= 0) factor *= 0.78;
  if (player.warmth <= 0) factor *= 0.85;
  return factor;
}

/**
 * Walk the traveller by a raw direction for one tick. The pond is a wall:
 * a step that would land in open water is slid along the shore instead.
 */
export function movePlayer(player, dt, rawX, rawY) {
  const length = Math.hypot(rawX, rawY);
  player.moving = length > 0.01;
  if (!player.moving) return;
  const speed = PLAYER.walkSpeed * moveFactor(player);
  const dx = (rawX / Math.max(1, length)) * speed * dt;
  const dy = (rawY / Math.max(1, length)) * speed * dt;
  const nextX = clamp(player.x + dx, 26, WORLD_WIDTH - 26);
  const nextY = clamp(player.y + dy, 26, WORLD_HEIGHT - 26);
  if (!isWater(nextX, nextY)) {
    player.x = nextX;
    player.y = nextY;
  } else if (!isWater(nextX, player.y)) {
    player.x = nextX;
  } else if (!isWater(player.x, nextY)) {
    player.y = nextY;
  }
  if (Math.abs(rawX) > 0.2) player.facing = rawX > 0 ? 1 : -1;
  player.walkCycle += dt * 11;
  player.stepCycle += dt * speed;
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

/** The body's four measures as 0..1 fractions, the way the HUD bars want them. */
export function playerFractions(player) {
  return {
    health: Math.max(0, player.hp / PLAYER.maxHealth),
    hunger: Math.max(0, player.hunger / PLAYER.maxHunger),
    thirst: Math.max(0, player.thirst / PLAYER.maxThirst),
    warmth: Math.max(0, player.warmth / PLAYER.maxWarmth),
  };
}

const NODE_NAMES = {
  pine: 'a pine', rock: 'a boulder', bush: 'a berry bush', flax: 'flax',
  shroom: 'a glowcap cluster', crystal: 'a sparkshard crystal',
};

/**
 * The single most useful sentence for this moment: a wolf at your back beats
 * a pine at your front, thirst beats hunger, and dusk beats everything
 * except the cold already in your bones.
 */
export function contextHint(state, nearFire) {
  const p = state.player;
  const inv = state.inventory;
  const night = state.timeOfDay >= NIGHT_AT;
  const wolfClose = state.wolves.some((w) => !w.dead && Math.hypot(w.x - p.x, w.y - p.y) < 300);
  const boarClose = state.boars.some((b) => !b.dead && Math.hypot(b.x - p.x, b.y - p.y) < 260);
  if (wolfClose && !nearFire) return 'Wolves! Click to strike — or run for the firelight';
  if (wolfClose) return 'The pack circles the light. Hold your ground, spear ready';
  if (boarClose) return 'A Thornback has your scent — sidestep its charge, then strike';
  if (p.workTarget) return `Hold E — working ${NODE_NAMES[p.workTarget.type]} (${p.workTarget.hits} left)`;
  if (p.thirst < THIRST_WARNING) {
    return nearWater(p.x, p.y) ? 'Thirsty — press R to drink from the pond' : 'Thirsty — find the pond in the mire, south-west, and drink (R)';
  }
  if (p.warmth < WARMTH_WARNING && !nearFire) return 'Freezing — get to a fire or a shelter\'s lee';
  if (p.hunger < HUNGER_WARNING && (inv.stew > 0 || inv.meat > 0 || inv.berry > 0 || inv.mushroom > 0)) {
    return 'Hungry — press Q to eat';
  }
  if (night) return nearFire ? 'Night. The fire holds them off — mend, cook (F), endure' : 'Night — get back to the firelight!';
  if (state.timeOfDay >= 0.55) return 'Dusk is coming — press B and raise a fire before dark';
  if (inv.berry > 0 && inv.mushroom > 0) return 'Berry + glowcap make stew at a campfire (stand close, press F)';
  if (state.day === 1 && state.stats.gathered === 0) return 'WASD to walk · hold E at a pine to chop wood';
  return 'WASD walk · E work · click strike · B build · F cook/light · Q eat · R drink';
}
