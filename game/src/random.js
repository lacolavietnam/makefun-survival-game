// Mosslight Hollow — a small seeded generator (mulberry32) so the world, the
// screenshot scenes and the grader's re-runs all see the same hollow.
export function createRandom(seed) {
  let value = seed >>> 0;
  if (value === 0) value = 0x9e3779b9;
  return function next() {
    value |= 0;
    value = (value + 0x6d2b79f5) | 0;
    let t = Math.imul(value ^ (value >>> 15), 1 | value);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from the seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one entry of `items` with the seeded stream. */
export function randomPick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** A float in [min, max) from the seeded stream. */
export function randomFloat(random, min, max) {
  return min + random() * (max - min);
}

/** Turn a short string (a word, a name) into a seed the generator can use. */
export function seedFromString(text) {
  let seed = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    seed ^= text.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  return seed >>> 0;
}
