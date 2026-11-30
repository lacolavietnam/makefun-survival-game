// Mosslight Hollow — the wolves: they stalk at the edge of the dark, chase a lone
// traveller, and back away from firelight. One file, one job: wolf behaviour only.
import { CAMPFIRE_LIGHT, TORCH_LIGHT, WOLF } from './config.js';
import { distance } from './world.js';

/** A wolf that just got hit runs off for a while instead of biting back. */
function fleeWolf(wolf, player, dt) {
  wolf.flee -= dt;
  const away = Math.atan2(wolf.y - player.y, wolf.x - player.x);
  const speed = WOLF.speed * 1.6;
  wolf.x += Math.cos(away) * speed * dt;
  wolf.y += Math.sin(away) * speed * dt;
}

/**
 * Advance every wolf one tick. Returns an event mask (EVENT_OVER is set by the
 * world when health reaches zero; wolves only deal damage here).
 */
export function updateWolves(state, dt, random, nearFire, nearShelter) {
  const p = state.player;
  let events = 0;
  const night = state.timeOfDay >= 0.66;
  for (const wolf of state.wolves) {
    if (wolf.dead) continue;
    wolf.cooldown = Math.max(0, wolf.cooldown - dt);
    wolf.phase += dt * 3;
    const d = distance(wolf.x, wolf.y, p.x, p.y);

    if (wolf.flee > 0) {
      fleeWolf(wolf, p, dt);
      continue;
    }

    // Firelight is a wall: a wolf inside a campfire's glow circles it, never enters.
    let fireAt = null;
    for (const s of state.structures) {
      if (!s.lit) continue;
      const radius = s.type === 'campfire' ? CAMPFIRE_LIGHT : s.type === 'torch' ? TORCH_LIGHT : 0;
      if (radius > 0 && distance(wolf.x, wolf.y, s.x, s.y) < radius * 0.72) {
        fireAt = s;
        break;
      }
    }
    if (fireAt) {
      const angle = Math.atan2(wolf.y - fireAt.y, wolf.x - fireAt.x);
      const target = Math.atan2(wolf.y - fireAt.y, wolf.x - fireAt.x) + dt * 0.6;
      const radius = (fireAt.type === 'campfire' ? CAMPFIRE_LIGHT : TORCH_LIGHT) * 0.78;
      wolf.x = fireAt.x + Math.cos(target) * radius;
      wolf.y = fireAt.y + Math.sin(target) * radius;
      wolf.state = 'repelled';
      continue;
    }

    // A shelter's threshold is safe ground too.
    if (nearShelter && nearShelter(wolf.x, wolf.y)) {
      wolf.state = 'repelled';
      const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      wolf.x += Math.cos(away) * WOLF.speed * 0.8 * dt;
      wolf.y += Math.sin(away) * WOLF.speed * 0.8 * dt;
      continue;
    }

    if (night || d < 260) {
      // Chase: steer at the player, with a little weave so the pack does not stack.
      const weave = Math.sin(wolf.phase * 0.5) * 0.35;
      const angle = Math.atan2(p.y - wolf.y, p.x - wolf.x) + weave;
      const speed = night ? WOLF.nightSpeed : WOLF.speed;
      wolf.x += Math.cos(angle) * speed * dt;
      wolf.y += Math.sin(angle) * speed * dt;
      wolf.state = 'chase';
      if (d < WOLF.radius + 20 && wolf.cooldown <= 0) {
        wolf.cooldown = WOLF.attackCooldown;
        p.hp -= WOLF.damage;
        state.messages.push({ text: `A wolf bites! -${WOLF.damage} health`, life: 2.5 });
        if (state.messages.length > 3) state.messages.shift();
      }
    } else {
      // Daytime, far away: stalk slowly toward the clearing, waiting for dusk.
      const angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      wolf.x += Math.cos(angle) * WOLF.speed * 0.35 * dt;
      wolf.y += Math.sin(angle) * WOLF.speed * 0.35 * dt;
      wolf.state = 'stalk';
    }

    // Wolves stay inside the hollow.
    wolf.x = Math.max(30, Math.min(2570, wolf.x));
    wolf.y = Math.max(30, Math.min(1870, wolf.y));
  }
  return events;
}

/** Distance from the player to the closest living wolf, or Infinity when none hunt. */
export function nearestWolfDistance(state) {
  const p = state.player;
  let best = Infinity;
  for (const wolf of state.wolves) {
    if (wolf.dead) continue;
    best = Math.min(best, distance(wolf.x, wolf.y, p.x, p.y));
  }
  return best;
}
