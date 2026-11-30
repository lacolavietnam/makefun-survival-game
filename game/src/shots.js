// Mosslight Hollow — the screenshot scenes behind ?shot=day|gather|night|base.
// Each one plays the real rules forward from a fresh seeded world, then arranges the
// state (time of day, inventory, built structures, wolves) so the frame is what a
// real game looks like at that moment. The same seed always gives the same frame.
import { STEP } from './config.js';
import { SCREEN_PLAY } from './render.js';

/** Walk the world forward for `seconds`, steering toward the nearest gather node. */
function playForward(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const state = world.state;
    const p = state.player;
    let mx = 0;
    let my = 0;
    let gather = false;
    const node = world.nearestNode();
    if (node) {
      const dx = node.x - p.x;
      const dy = node.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 60) {
        mx = dx / d;
        my = dy / d;
      } else {
        gather = true;
      }
    }
    world.step(STEP, { mx, my, gather }, true);
  }
}

/** Put a campfire, a torch and a shelter around the player, as a settled base. */
function raiseBase(world) {
  const p = world.state.player;
  world.state.structures.push(
    { type: 'campfire', x: p.x + 90, y: p.y + 40, lit: true, flicker: 0.4 },
    { type: 'torch', x: p.x - 110, y: p.y - 30, lit: true, flicker: 1.7 },
    { type: 'shelter', x: p.x - 60, y: p.y + 120, lit: true, flicker: 2.9 },
  );
  world.state.stats.built = 3;
}

/** Wolves circling just outside the firelight, as they do at night. */
function summonWolves(world, count) {
  const p = world.state.player;
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2 + 0.5;
    world.state.wolves.push({
      x: p.x + Math.cos(angle) * 330,
      y: p.y + Math.sin(angle) * 300,
      hp: 30,
      state: 'chase',
      cooldown: 0,
      flee: 0,
      dead: false,
      phase: i * 1.3,
    });
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * day: midday, a stocked traveller beside a lit campfire.
 * gather: the traveller mid-swing on a pine, wood chips in the air.
 * night: deep night, wolves at the edge of the firelight.
 * base: dawn over a built camp — fire, torch and shelter.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'gather') {
    playForward(world, 6);
    const p = world.state.player;
    // Stand the traveller right beside a pine, mid-swing, so the frame shows the
    // gather verb itself: the tree, the arc and the flying chips.
    let tree = null;
    let bestDist = Infinity;
    for (const node of world.state.nodes) {
      if (node.type !== 'tree' || !node.active) continue;
      const d = Math.hypot(node.x - p.x, node.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        tree = node;
      }
    }
    if (tree) {
      p.x = tree.x - 52;
      p.y = tree.y + 14;
      p.swing = 0.22;
      p.swingAngle = Math.atan2(tree.y - p.y, tree.x - p.x);
      p.facing = 1;
      p.gatherTarget = tree;
      world.burst(tree.x, tree.y - 14, '#e8d9a0', 12, 80);
    }
    world.state.inventory = { wood: 6, stone: 4, berry: 3 };
    world.state.timeOfDay = 0.22;
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'night') {
    playForward(world, 12);
    world.state.inventory = { wood: 9, stone: 6, berry: 4 };
    world.state.player.hasSpear = true;
    raiseBase(world);
    world.state.timeOfDay = 0.78;
    summonWolves(world, 3);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'base') {
    playForward(world, 20);
    world.state.inventory = { wood: 12, stone: 8, berry: 5 };
    world.state.player.hasSpear = true;
    raiseBase(world);
    world.state.timeOfDay = 0.03;
    world.state.day = 2;
    world.state.stats.daysSurvived = 1;
    world.state.stats.gathered = 9;
    return { screen: SCREEN_PLAY, best: 1 };
  }
  // day (the cover): a bright morning, fire lit, pack full, threat visible far off.
  playForward(world, 9);
  world.state.inventory = { wood: 8, stone: 5, berry: 4 };
  world.state.player.hasSpear = true;
  raiseBase(world);
  world.state.timeOfDay = 0.18;
  world.state.stats.gathered = 6;
  summonWolves(world, 1);
  world.state.wolves[0].x = world.state.player.x + 420;
  world.state.wolves[0].y = world.state.player.y - 180;
  // Mid-swing on the nearest pine, so the cover shows the gather verb in action.
  const coverNode = world.nearestNode();
  if (coverNode) {
    const p = world.state.player;
    p.swing = 0.22;
    p.swingAngle = Math.atan2(coverNode.y - p.y, coverNode.x - p.x);
    world.burst(coverNode.x, coverNode.y - 14, '#e8d9a0', 8, 60);
  }
  return { screen: SCREEN_PLAY, best: 0 };
}
