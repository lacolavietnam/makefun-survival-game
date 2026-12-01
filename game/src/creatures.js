// Mosslight Hollow — everything that moves on its own: the wolf pack and the
// black Ashmane that leads it on later nights, the Thornback boars that own
// the daylight, the rabbits that feed you if you are quick or patient, and
// the small lights (fireflies, grove wisps) that drift for nobody. Wolves
// think in four states — stalk, chase, circle the light, flee — and fences
// and firelight are walls to them.
import {
  ALPHA, BOAR, LIGHT_RADIUS, NIGHT_AT, RABBIT, WEATHER, WOLF, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { biomeAt, isWater } from './biomes.js';

export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// How close a wolf must be to bite: its own body plus the traveller's.
const BITE_REACH = 34;

/** How much light covers a point: the strongest lit structure's radius there. */
function lightAt(state, x, y) {
  let best = 0;
  for (const s of state.structures) {
    if (!s.lit) continue;
    const radius = LIGHT_RADIUS[s.type] ?? 0;
    if (radius > 0 && distanceBetween(x, y, s.x, s.y) < radius) best = Math.max(best, radius);
  }
  return best;
}

/** Is a point inside the safe lee of a shelter? */
function shelteredAt(state, x, y) {
  return state.structures.some((s) => s.type === 'shelter' && distanceBetween(x, y, s.x, s.y) < 140);
}

/** Push a creature out of fence circles and pond water after it moves. */
function respectObstacles(state, c) {
  for (const s of state.structures) {
    if (s.type !== 'fence') continue;
    const d = distanceBetween(c.x, c.y, s.x, s.y);
    if (d < 36 && d > 0.01) {
      c.x = s.x + ((c.x - s.x) / d) * 36;
      c.y = s.y + ((c.y - s.y) / d) * 36;
    }
  }
  if (isWater(c.x, c.y)) {
    // Paws stop at the shore: back the creature out the way it came.
    c.x = c.prevX ?? c.x;
    c.y = c.prevY ?? c.y;
  }
  c.x = Math.max(28, Math.min(WORLD_WIDTH - 28, c.x));
  c.y = Math.max(28, Math.min(WORLD_HEIGHT - 28, c.y));
}

function makeWolf(state, random, alpha) {
  const p = state.player;
  const angle = random() * Math.PI * 2;
  const dist = 640 + random() * 220;
  return {
    kind: alpha ? 'alpha' : 'wolf',
    x: Math.max(40, Math.min(WORLD_WIDTH - 40, p.x + Math.cos(angle) * dist)),
    y: Math.max(40, Math.min(WORLD_HEIGHT - 40, p.y + Math.sin(angle) * dist)),
    hp: alpha ? ALPHA.health : WOLF.health,
    maxHp: alpha ? ALPHA.health : WOLF.health,
    radius: alpha ? ALPHA.radius : WOLF.radius,
    state: 'stalk',
    biteTimer: 0,
    flee: 0,
    dead: false,
    phase: random() * Math.PI * 2,
    prevX: 0,
    prevY: 0,
  };
}

/**
 * The night director: keep the pack at the size this night deserves, and send
 * the Ashmane on its nights. A burning beacon draws a bigger pack — that is
 * the bargain of the signal night. Called every tick; it only acts at night.
 */
export function directSpawns(state, dt, random) {
  const night = state.timeOfDay >= NIGHT_AT;
  if (!night) return;
  state.spawnTimer -= dt;
  if (state.spawnTimer > 0) return;
  state.spawnTimer = 4 + random() * 3;
  const alive = state.wolves.filter((w) => !w.dead);
  const beaconBonus = state.quest.beaconLitTonight ? 3 : 0;
  const wanted = Math.min(9, 2 + state.day) + beaconBonus;
  if (alive.filter((w) => w.kind === 'wolf').length < wanted) {
    state.wolves.push(makeWolf(state, random, false));
    if (alive.length === 0) state.messages.push({ text: 'Night — the pack is hunting!', life: 3.5 });
  }
  const alphaNight = state.day >= ALPHA.firstNight && state.day % 2 === 0;
  if (alphaNight && !alive.some((w) => w.kind === 'alpha')) {
    state.wolves.push(makeWolf(state, random, true));
    state.messages.push({ text: 'A huge black shape pads between the trees — the Ashmane!', life: 4 });
  }
}

/** Rabbits live by day: keep a few grazing, and let them bolt for the burrows at night. */
export function tendRabbits(state, dt, random) {
  const night = state.timeOfDay >= NIGHT_AT;
  if (night) {
    state.rabbits = [];
    return;
  }
  state.rabbitTimer -= dt;
  if (state.rabbits.length < RABBIT.count && state.rabbitTimer <= 0) {
    state.rabbitTimer = 2.5;
    const angle = random() * Math.PI * 2;
    const dist = 420 + random() * 320;
    const x = state.player.x + Math.cos(angle) * dist;
    const y = state.player.y + Math.sin(angle) * dist;
    if (x > 40 && x < WORLD_WIDTH - 40 && y > 40 && y < WORLD_HEIGHT - 40 && !isWater(x, y)) {
      state.rabbits.push({
        x, y, hp: RABBIT.health, dead: false, dir: random() * Math.PI * 2,
        turnTimer: random() * 2, phase: random() * Math.PI * 2, prevX: x, prevY: y,
      });
    }
  }
  for (const rabbit of state.rabbits) {
    if (rabbit.dead) continue;
    rabbit.phase += dt * 9;
    const p = state.player;
    const threatNear = Math.min(
      distanceBetween(rabbit.x, rabbit.y, p.x, p.y),
      ...state.wolves.map((w) => (w.dead ? Infinity : distanceBetween(rabbit.x, rabbit.y, w.x, w.y))),
    );
    rabbit.prevX = rabbit.x;
    rabbit.prevY = rabbit.y;
    if (threatNear < 130) {
      const away = Math.atan2(rabbit.y - p.y, rabbit.x - p.x);
      rabbit.x += Math.cos(away) * RABBIT.fleeSpeed * dt;
      rabbit.y += Math.sin(away) * RABBIT.fleeSpeed * dt;
    } else {
      rabbit.turnTimer -= dt;
      if (rabbit.turnTimer <= 0) {
        rabbit.turnTimer = 1.4 + random() * 2.4;
        rabbit.dir += (random() - 0.5) * 1.8;
      }
      rabbit.x += Math.cos(rabbit.dir) * RABBIT.wanderSpeed * dt;
      rabbit.y += Math.sin(rabbit.dir) * RABBIT.wanderSpeed * dt;
    }
    respectObstacles(state, rabbit);
    // A set snare is a quiet end: the trap springs, the meat waits in it.
    for (const s of state.structures) {
      if (s.type === 'snare' && s.armed && distanceBetween(rabbit.x, rabbit.y, s.x, s.y) < 30) {
        s.armed = false;
        s.hasMeat = true;
        rabbit.dead = true;
        state.stats.snared += 1;
      }
    }
  }
  state.rabbits = state.rabbits.filter((r) => !r.dead);
}

function makeBoar(state, random) {
  // Boars root in the stone country and the meadow's east edge.
  for (let tries = 0; tries < 24; tries += 1) {
    const x = WORLD_WIDTH * (0.55 + random() * 0.4);
    const y = WORLD_HEIGHT * (0.15 + random() * 0.6);
    const biome = biomeAt(x, y);
    if ((biome === 'boulderfield' || biome === 'meadow') && !isWater(x, y)) {
      return {
        x, y, hp: BOAR.health, maxHp: BOAR.health, radius: BOAR.radius,
        mode: 'graze', dir: random() * Math.PI * 2, turnTimer: 1 + random() * 2,
        windup: 0, chargeTime: 0, chargeAngle: 0, ramTimer: 0,
        dead: false, phase: random() * Math.PI * 2, prevX: x, prevY: y,
      };
    }
  }
  return null;
}

/**
 * The Thornbacks' day. A boar grazes until the traveller strays close; then
 * it paws the ground (the wind-up is the warning), charges in a straight
 * line, and rams whatever it reaches. Returns true when a ram lands.
 */
export function tendBoars(state, dt, random) {
  const night = state.timeOfDay >= NIGHT_AT;
  state.boars = state.boars.filter((b) => !b.dead);
  if (night) return false; // boars den down at night; the dark belongs to wolves
  if (state.boars.length < BOAR.count && random() < dt * 0.25) {
    const boar = makeBoar(state, random);
    if (boar) state.boars.push(boar);
  }
  const p = state.player;
  let rammed = false;
  for (const boar of state.boars) {
    boar.phase += dt * 6;
    boar.ramTimer = Math.max(0, boar.ramTimer - dt);
    boar.prevX = boar.x;
    boar.prevY = boar.y;
    const d = distanceBetween(boar.x, boar.y, p.x, p.y);
    if (boar.mode === 'graze') {
      boar.turnTimer -= dt;
      if (boar.turnTimer <= 0) {
        boar.turnTimer = 1.6 + random() * 2.6;
        boar.dir += (random() - 0.5) * 2.2;
      }
      boar.x += Math.cos(boar.dir) * BOAR.wanderSpeed * dt;
      boar.y += Math.sin(boar.dir) * BOAR.wanderSpeed * dt;
      if (d < BOAR.noticeRange) {
        boar.mode = 'windup';
        boar.windup = BOAR.windupSeconds;
        state.messages.push({ text: 'A Thornback paws the ground — move!', life: 2 });
        if (state.messages.length > 3) state.messages.shift();
      }
    } else if (boar.mode === 'windup') {
      boar.chargeAngle = Math.atan2(p.y - boar.y, p.x - boar.x);
      boar.windup -= dt;
      if (boar.windup <= 0) {
        boar.mode = 'charge';
        boar.chargeTime = BOAR.chargeSeconds;
      }
    } else if (boar.mode === 'charge') {
      boar.chargeTime -= dt;
      boar.x += Math.cos(boar.chargeAngle) * BOAR.chargeSpeed * dt;
      boar.y += Math.sin(boar.chargeAngle) * BOAR.chargeSpeed * dt;
      if (d < boar.radius + 26 && boar.ramTimer <= 0) {
        boar.ramTimer = BOAR.ramCooldown;
        p.hp -= BOAR.ram;
        p.hurtFlash = 0.5;
        rammed = true;
        state.messages.push({ text: `The Thornback rams you! -${BOAR.ram}`, life: 2.2 });
        if (state.messages.length > 3) state.messages.shift();
        boar.mode = 'graze';
        boar.turnTimer = 2;
      }
      if (boar.chargeTime <= 0) {
        boar.mode = 'graze';
        boar.turnTimer = 1.5;
      }
    }
    respectObstacles(state, boar);
  }
  return rammed;
}

/**
 * Advance the pack one tick. Returns what the world needs to react to:
 * whether teeth found the traveller, and how many wolves fell.
 */
export function updateWolves(state, dt) {
  const p = state.player;
  const night = state.timeOfDay >= NIGHT_AT;
  let bitten = false;
  for (const wolf of state.wolves) {
    if (wolf.dead) continue;
    wolf.biteTimer = Math.max(0, wolf.biteTimer - dt);
    wolf.phase += dt * 3.2;
    wolf.prevX = wolf.x;
    wolf.prevY = wolf.y;
    const d = distanceBetween(wolf.x, wolf.y, p.x, p.y);
    const light = lightAt(state, wolf.x, wolf.y);
    const isAlpha = wolf.kind === 'alpha';
    // Firelight is a wall — except the Ashmane walks through a torch's ring
    // and only a campfire's heart turns it; it ignores a shelter's lee too.
    const turnedByLight = isAlpha
      ? campfireDistance(state, wolf) < LIGHT_RADIUS.campfire * 0.52
      : light > 0;
    if (wolf.flee > 0) {
      wolf.flee -= dt;
      wolf.state = 'flee';
      const away = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      wolf.x += Math.cos(away) * WOLF.chaseSpeed * 1.5 * dt;
      wolf.y += Math.sin(away) * WOLF.chaseSpeed * 1.5 * dt;
    } else if (turnedByLight || (!isAlpha && shelteredAt(state, wolf.x, wolf.y))) {
      wolf.state = 'circle';
      circleTheLight(state, wolf, dt);
    } else if (night || d < 280) {
      wolf.state = 'chase';
      const weave = Math.sin(wolf.phase * 0.55) * 0.32;
      const angle = Math.atan2(p.y - wolf.y, p.x - wolf.x) + weave;
      const speed = isAlpha ? ALPHA.chaseSpeed : WOLF.chaseSpeed + WOLF.nightSpeedBonus + (state.day - 1) * WOLF.speedPerNight;
      wolf.x += Math.cos(angle) * speed * dt;
      wolf.y += Math.sin(angle) * speed * dt;
      const biteReach = wolf.radius + BITE_REACH;
      if (d < biteReach && wolf.biteTimer <= 0) {
        wolf.biteTimer = WOLF.biteCooldown;
        p.hp -= isAlpha ? ALPHA.bite : WOLF.bite;
        p.hurtFlash = 0.5;
        bitten = true;
        state.messages.push({ text: isAlpha ? `The Ashmane mauls you! -${ALPHA.bite}` : `A wolf bites! -${WOLF.bite}`, life: 2.2 });
        if (state.messages.length > 3) state.messages.shift();
      }
    } else {
      wolf.state = 'stalk';
      const angle = Math.atan2(p.y - wolf.y, p.x - wolf.x);
      wolf.x += Math.cos(angle) * WOLF.stalkSpeed * dt;
      wolf.y += Math.sin(angle) * WOLF.stalkSpeed * dt;
    }
    respectObstacles(state, wolf);
  }
  return { bitten };
}

/** Distance from a wolf to the nearest campfire (the Ashmane respects only these). */
function campfireDistance(state, wolf) {
  let best = Infinity;
  for (const s of state.structures) {
    if (s.type === 'campfire' && s.lit) best = Math.min(best, distanceBetween(wolf.x, wolf.y, s.x, s.y));
  }
  return best;
}

/** A turned wolf pads around the light that turned it, watching, not entering. */
function circleTheLight(state, wolf, dt) {
  let anchor = null;
  let best = Infinity;
  for (const s of state.structures) {
    if (!s.lit && s.type !== 'shelter') continue;
    const d = distanceBetween(wolf.x, wolf.y, s.x, s.y);
    if (d < best) {
      best = d;
      anchor = s;
    }
  }
  if (!anchor) return;
  const ring = (LIGHT_RADIUS[anchor.type] ?? 130) * 0.8 + wolf.radius;
  const angle = Math.atan2(wolf.y - anchor.y, wolf.x - anchor.x) + dt * 0.55;
  wolf.x = anchor.x + Math.cos(angle) * ring;
  wolf.y = anchor.y + Math.sin(angle) * ring;
}

/** Fireflies by dusk and night; pale wisps drift over the grove after dark. */
export function createAmbient(random) {
  const fireflies = [];
  for (let i = 0; i < WEATHER.fireflies; i += 1) {
    fireflies.push({
      x: random() * WORLD_WIDTH, y: random() * WORLD_HEIGHT,
      phase: random() * Math.PI * 2, speed: 0.35 + random() * 0.75,
    });
  }
  const wisps = [];
  for (let i = 0; i < WEATHER.wisps; i += 1) {
    wisps.push({
      angle: (i / WEATHER.wisps) * Math.PI * 2,
      radius: 120 + random() * 200,
      speed: 0.08 + random() * 0.1,
      bob: random() * Math.PI * 2,
    });
  }
  return { fireflies, wisps };
}

export function updateAmbient(ambient, dt) {
  for (const f of ambient.fireflies) {
    f.phase += dt * f.speed;
    f.x += Math.cos(f.phase) * 11 * dt;
    f.y += Math.sin(f.phase * 0.7) * 9 * dt;
  }
  for (const w of ambient.wisps) {
    w.angle += dt * w.speed;
    w.bob += dt * 0.9;
  }
}
