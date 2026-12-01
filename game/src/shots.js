// Mosslight Hollow — the four staged scenes behind ?shot=cover|quest|night|base.
// Each starts from a fresh seeded world, plays the real rules forward a few
// seconds so the hollow settles, then arranges the honest furniture of that
// moment (a stocked pack, a raised camp, a beacon dark and a beacon burning)
// the way real play leaves it. Same seed, same frame, every time.
import { CLEARING, STEP } from './config.js';
import { createRandom } from './random.js';
import { burst, questSparkle } from './effects.js';
import { SCREEN_PLAY } from './hud.js';

const stageRandom = createRandom(20261201);

/** Let the world breathe for a few seconds with nobody steering. */
function settle(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) world.step(STEP, {}, true);
}

/** Stand a structure of the world's own shape at a spot. */
function place(world, type, x, y, extra = {}) {
  world.state.structures.push({
    type, x, y,
    lit: type === 'campfire' || type === 'torch',
    flicker: stageRandom() * Math.PI * 2,
    armed: type === 'snare',
    hasMeat: false,
    ...extra,
  });
}

/** The camp a careful traveller has by dusk: fire, torch, fence, shelter. */
function raiseCamp(world, cx, cy) {
  place(world, 'campfire', cx + 84, cy + 38);
  place(world, 'torch', cx - 118, cy - 42);
  place(world, 'fence', cx + 6, cy + 118);
  place(world, 'fence', cx + 66, cy + 110);
  place(world, 'shelter', cx - 84, cy + 104);
  place(world, 'snare', cx + 168, cy - 66);
}

/** A wolf of the world's own shape, standing where the scene needs it. */
function placeWolf(world, x, y, kind = 'wolf') {
  world.state.wolves.push({
    kind, x, y,
    hp: kind === 'alpha' ? 95 : 30,
    maxHp: kind === 'alpha' ? 95 : 30,
    radius: kind === 'alpha' ? 23 : 15,
    state: 'circle', biteTimer: 0, flee: 0, dead: false,
    phase: stageRandom() * Math.PI * 2, prevX: x, prevY: y,
  });
}

function placeRabbit(world, x, y) {
  world.state.rabbits.push({
    x, y, hp: 10, dead: false, dir: 0.6, turnTimer: 2,
    phase: stageRandom() * Math.PI * 2, prevX: x, prevY: y,
  });
}

/** A Thornback of the world's own shape, grazing where the scene needs it. */
function placeBoar(world, x, y, mode = 'graze') {
  world.state.boars.push({
    x, y, hp: 46, maxHp: 46, radius: 19,
    mode, dir: 0.4, turnTimer: 2, windup: 0.5, chargeTime: 0, chargeAngle: 0,
    ramTimer: 0, dead: false, phase: stageRandom() * Math.PI * 2, prevX: x - 4, prevY: y,
  });
}

/** Mark the quest chain's first errands done, the way real play leaves them. */
function questProgress(world, steps, shards) {
  world.state.quest.stepIndex = steps;
  world.state.stats.shardsGathered = shards;
}

/** Walk the traveller to a pine near the clearing and set them mid-chop. */
function midChop(world) {
  const p = world.state.player;
  let pine = null;
  let best = Infinity;
  for (const node of world.state.nodes) {
    if (node.type !== 'pine' || !node.active) continue;
    const d = Math.hypot(node.x - CLEARING.x, node.y - CLEARING.y);
    if (d < best) {
      best = d;
      pine = node;
    }
  }
  if (!pine) return;
  pine.hits = 2; // one good swing already in it
  p.x = pine.x - 54;
  p.y = pine.y + 16;
  p.facing = 1;
  p.swing = 0.22;
  p.swingAngle = Math.atan2(pine.y - p.y, pine.x - p.x);
  p.workTarget = pine;
  p.workProgress = 0.4;
  burst(world.state.effects, stageRandom, pine.x, pine.y - 16, '#a97c50', 12, 85);
}

/**
 * Set `world` to the named scene; returns what the HUD needs to draw over it.
 * cover: morning, mid-chop, camp raised, quest panel open on errand one, a
 *        Thornback grazing at the meadow's edge.
 * quest: dusk in the stone country — sparkshard crystals, the beacon newly
 *        raised and still dark, the build menu open on its glowing row.
 * night: the signal night — the beacon burning with its beam sweeping, the
 *        pack and the Ashmane at the firelight's edge.
 * base: dawn of day 5, a fenced camp under a lit beacon, three pips filled,
 *        the chain one errand from done.
 */
export function stageShot(name, world) {
  world.reset();
  const p = world.state.player;
  if (name === 'quest') {
    settle(world, 4);
    p.x = CLEARING.x - 30;
    p.y = CLEARING.y + 6;
    raiseCamp(world, CLEARING.x, CLEARING.y);
    place(world, 'beacon', CLEARING.x + 210, CLEARING.y - 120);
    world.state.inventory = { wood: 9, stone: 7, berry: 5, fiber: 6, mushroom: 3, meat: 1, stew: 1, shard: 2 };
    p.hasSpear = true;
    p.thirst = 64;
    p.warmth = 78;
    questProgress(world, 2, 7);
    world.state.stats.built = 6;
    world.state.timeOfDay = 0.6;
    return { screen: SCREEN_PLAY, best: 0, buildMenuOpen: true };
  }
  if (name === 'night') {
    settle(world, 5);
    p.x = CLEARING.x + 6;
    p.y = CLEARING.y + 16;
    raiseCamp(world, CLEARING.x, CLEARING.y);
    place(world, 'beacon', CLEARING.x + 196, CLEARING.y - 96, { lit: true });
    p.hasSpear = true;
    p.hasAxe = true;
    world.state.inventory = { wood: 7, stone: 5, berry: 3, fiber: 2, mushroom: 2, meat: 1, stew: 1, shard: 0 };
    p.thirst = 58;
    p.warmth = 44;
    world.state.day = 3;
    world.state.stats.nightsSurvived = 2;
    world.state.stats.gathered = 14;
    world.state.stats.built = 7;
    questProgress(world, 3, 6);
    world.state.quest.beaconLitTonight = true;
    world.state.timeOfDay = 0.8;
    const fx = CLEARING.x + 84;
    const fy = CLEARING.y + 38;
    placeWolf(world, fx + 250, fy - 60);
    placeWolf(world, fx - 268, fy + 88);
    placeWolf(world, fx + 40, fy + 262);
    placeWolf(world, fx - 190, fy - 205, 'alpha');
    return { screen: SCREEN_PLAY, best: 2, buildMenuOpen: false };
  }
  if (name === 'base') {
    settle(world, 6);
    p.x = CLEARING.x - 16;
    p.y = CLEARING.y + 10;
    raiseCamp(world, CLEARING.x, CLEARING.y);
    place(world, 'torch', CLEARING.x + 176, CLEARING.y + 66);
    place(world, 'fence', CLEARING.x - 52, CLEARING.y + 122);
    place(world, 'beacon', CLEARING.x + 232, CLEARING.y - 60);
    for (const s of world.state.structures) if (s.type === 'snare') s.hasMeat = true;
    p.hasSpear = true;
    p.hasAxe = true;
    world.state.inventory = { wood: 11, stone: 8, berry: 4, fiber: 5, mushroom: 3, meat: 2, stew: 2, shard: 3 };
    p.thirst = 82;
    p.warmth = 96;
    world.state.day = 5;
    world.state.stats.nightsSurvived = 4;
    world.state.stats.gathered = 21;
    world.state.stats.built = 9;
    world.state.stats.cooked = 3;
    world.state.stats.snared = 1;
    world.state.stats.boarsDown = 1;
    questProgress(world, 3, 8);
    world.state.timeOfDay = 0.04;
    placeRabbit(world, CLEARING.x - 190, CLEARING.y - 90);
    placeRabbit(world, CLEARING.x + 230, CLEARING.y + 150);
    return { screen: SCREEN_PLAY, best: 4, buildMenuOpen: false };
  }
  // cover (the default): the whole game in one morning frame — the camp is
  // raised around the traveller's pine, so one frame holds work, home, the
  // quest's first errand and the boar that owns the east.
  settle(world, 3);
  midChop(world);
  raiseCamp(world, p.x, p.y);
  world.state.inventory = { wood: 8, stone: 6, berry: 4, fiber: 3, mushroom: 2, meat: 1, stew: 1, shard: 1 };
  p.hasSpear = true;
  p.thirst = 88;
  p.warmth = 92;
  world.state.stats.gathered = 5;
  world.state.stats.built = 5;
  world.state.stats.shardsGathered = 1;
  world.state.timeOfDay = 0.17;
  placeWolf(world, p.x + 430, p.y - 190);
  placeRabbit(world, p.x - 210, p.y + 120);
  placeBoar(world, p.x + 330, p.y + 150);
  questSparkle(world.state.effects, stageRandom, p.x, p.y - 30);
  return { screen: SCREEN_PLAY, best: 0, buildMenuOpen: false };
}
