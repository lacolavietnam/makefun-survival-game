// Mosslight Hollow — the seeded dice. One mulberry32 stream per world, so a
// seed always grows the same hollow: the layout, the weather and the staged
// screenshot scenes never disagree about what is where.
export function createRandom(seed) {
  let state = seed >>> 0;
  if (state === 0) state = 0x85ebca6b;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Roll a whole number between low and high, both included. */
export function randomRangeInt(random, low, high) {
  return low + Math.floor(random() * (high - low + 1));
}

/** Roll a float in [low, high). */
export function randomRange(random, low, high) {
  return low + random() * (high - low);
}

/** True with the given probability (0..1). */
export function randomChance(random, probability) {
  return random() < probability;
}

/** One element of a list, chosen by the stream. */
export function randomChoice(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A stable 0..1 hash of a tile coordinate, for decoration that never moves. */
export function tileHash(tx, ty) {
  let h = (tx * 0x27d4eb2d) ^ (ty * 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h ^= h >>> 13;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
