// Mosslight Hollow — the player: the traveller's own state, movement, and the
// contextual hint that tells the player what they can do right here, right now.
import { BUILD, HUNGER_WARNING, PLAYER, WORLD_HEIGHT, WORLD_WIDTH } from './config.js';

/** A fresh traveller waking in the clearing. */
export function createPlayer(x, y) {
  return {
    x,
    y,
    hp: PLAYER.maxHealth,
    hunger: PLAYER.maxHunger,
    facing: 1,
    moving: false,
    swing: 0,
    swingAngle: 0,
    attackCooldown: 0,
    gatherCooldown: 0,
    gatherTarget: null,
    gatherProgress: 0,
    hasSpear: false,
    torchesLit: 0,
  };
}

/** Move the player by a normalised direction, clamped inside the hollow. */
export function movePlayer(player, dt, mx, my) {
  const len = Math.hypot(mx, my);
  player.moving = len > 0.01;
  if (!player.moving) return;
  const nx = mx / Math.max(1, len);
  const ny = my / Math.max(1, len);
  player.x = Math.max(24, Math.min(WORLD_WIDTH - 24, player.x + nx * PLAYER.speed * dt));
  player.y = Math.max(24, Math.min(WORLD_HEIGHT - 24, player.y + ny * PLAYER.speed * dt));
  if (Math.abs(nx) > 0.2) player.facing = nx > 0 ? 1 : -1;
}

/** Health and hunger as 0..1 fractions, for the HUD bars. */
export function playerFractions(player) {
  return {
    health: Math.max(0, player.hp / PLAYER.maxHealth),
    hunger: Math.max(0, player.hunger / PLAYER.maxHunger),
  };
}

/**
 * One line of guidance for the current situation: what to gather, what to build,
 * or what is hunting the player. The HUD shows this at the bottom of the screen.
 */
export function contextHint(state, nearestNode) {
  const p = state.player;
  const night = state.timeOfDay >= 0.66;
  const wolfNear = state.wolves.some((w) => !w.dead && Math.hypot(w.x - p.x, w.y - p.y) < 320);
  if (wolfNear) return 'Wolf close — click to strike, or fall back to the fire!';
  if (nearestNode) {
    const name = nearestNode.type === 'tree' ? 'a pine' : nearestNode.type === 'rock' ? 'a stone' : 'a berry bush';
    return `Hold E to work ${name} (${nearestNode.hits} hits left)`;
  }
  if (p.hunger < HUNGER_WARNING && state.inventory.berry > 0) return 'Hungry — press Q to eat a mossberry';
  if (night) return 'Night — stay in the firelight, wolves fear the flame';
  if (state.timeOfDay >= 0.55) return 'Dusk — press B to build before dark';
  if (state.inventory.wood >= BUILD.campfire.wood && state.inventory.stone >= BUILD.campfire.stone) {
    return 'You can build a campfire — press B';
  }
  return 'WASD move · E gather · click attack · B build · Q eat';
}
