// Mosslight Hollow — the juice: wood chips when the axe lands, embers over the
// fire, dust at a running heel, "+3 wood" rising off a felled pine, golden
// sparks when a quest step closes, and the little jolt the whole screen takes
// when teeth find you. Nothing here knows the rules; the world asks for a
// burst and this file makes it visible.
export function createEffects() {
  return { particles: [], floaters: [], shake: 0, shakeX: 0, shakeY: 0 };
}

/** A spray of chips, sparks or splashes from one point. */
export function burst(effects, random, x, y, color, count, speed, gravity = 150) {
  for (let i = 0; i < count; i += 1) {
    const angle = random() * Math.PI * 2;
    const v = speed * (0.35 + random() * 0.85);
    effects.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - speed * 0.45,
      life: 0.45 + random() * 0.5,
      maxLife: 0.95,
      color,
      size: 1.6 + random() * 2.8,
      gravity,
    });
  }
}

/** A slow ember that climbs and wavers, for fires, torches and the beacon. */
export function ember(effects, random, x, y) {
  effects.particles.push({
    x: x + (random() - 0.5) * 14,
    y,
    vx: (random() - 0.5) * 9,
    vy: -26 - random() * 22,
    life: 0.9 + random() * 0.9,
    maxLife: 1.8,
    color: random() < 0.5 ? '#ffb347' : '#ff7b24',
    size: 1.4 + random() * 1.6,
    gravity: -12,
  });
}

/** A soft puff of dust kicked up by a heel, pale on the moss. */
export function dustPuff(effects, random, x, y) {
  effects.particles.push({
    x: x + (random() - 0.5) * 10,
    y: y + (random() - 0.5) * 4,
    vx: (random() - 0.5) * 16,
    vy: -8 - random() * 10,
    life: 0.5 + random() * 0.3,
    maxLife: 0.8,
    color: 'rgba(226,220,190,0.5)',
    size: 2.4 + random() * 2.6,
    gravity: -18,
  });
}

/** A ring of golden sparks: the hollow itself applauding a quest step done. */
export function questSparkle(effects, random, x, y) {
  for (let i = 0; i < 26; i += 1) {
    const angle = (i / 26) * Math.PI * 2 + random() * 0.2;
    const v = 60 + random() * 60;
    effects.particles.push({
      x, y,
      vx: Math.cos(angle) * v,
      vy: Math.sin(angle) * v - 26,
      life: 0.7 + random() * 0.5,
      maxLife: 1.2,
      color: random() < 0.6 ? '#ffd23e' : '#fff3b0',
      size: 1.8 + random() * 2.2,
      gravity: 40,
    });
  }
}

/** A line of text that rises off the world and fades: "+3 wood", "-9". */
export function floater(effects, x, y, text, color = '#ffe9b0') {
  effects.floaters.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
}

/** Jolt the camera: bigger hurts land harder. */
export function addShake(effects, amount) {
  effects.shake = Math.min(11, effects.shake + amount);
}

/** Advance every particle and floater one tick; decay the shake. */
export function updateEffects(effects, dt, random) {
  for (let i = effects.particles.length - 1; i >= 0; i -= 1) {
    const p = effects.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      effects.particles.splice(i, 1);
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = effects.floaters.length - 1; i >= 0; i -= 1) {
    const f = effects.floaters[i];
    f.life -= dt;
    f.y -= 34 * dt;
    if (f.life <= 0) effects.floaters.splice(i, 1);
  }
  effects.shake = Math.max(0, effects.shake - dt * 26);
  effects.shakeX = (random() - 0.5) * 2 * effects.shake;
  effects.shakeY = (random() - 0.5) * 2 * effects.shake;
}
