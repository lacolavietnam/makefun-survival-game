// Mosslight Hollow — the five grounds of the hollow. One function answers
// "what land is this?" for any point, and everything else (what grows there,
// what colour the renderer lays down, where the pond stops your feet) reads
// that answer. The zones are shapes, not a stored map, so any seed agrees.
import { WORLD_HEIGHT, WORLD_WIDTH } from './config.js';
import { tileHash } from './random.js';

export const BIOME = {
  MEADOW: 'meadow', // the heart: pale moss, flowers, the waking clearing
  PINEWOOD: 'pinewood', // north and west: dense dark pines
  BOULDERFIELD: 'boulderfield', // east: grey stone country, sparkshard crystals
  MIRE: 'mire', // south-west: mud, reeds and the pond you drink from
  GROVE: 'grove', // south-east: glowcap mushrooms under pale trees
};

// The pond is an ellipse in the mire; the grove is a circle in the south-east.
export const POND = { x: WORLD_WIDTH * 0.16, y: WORLD_HEIGHT * 0.8, rx: 300, ry: 185 };
export const GROVE = { x: WORLD_WIDTH * 0.83, y: WORLD_HEIGHT * 0.82, r: 330 };

function insideEllipse(x, y, e) {
  const dx = (x - e.x) / e.rx;
  const dy = (y - e.y) / e.ry;
  return dx * dx + dy * dy <= 1;
}

/** Is this point open water? Feet and paws both stop at the shore. */
export function isWater(x, y) {
  return insideEllipse(x, y, POND);
}

/**
 * Can the traveller drink here? True when open water lies within an arm's
 * reach in any direction — the shore of the pond, all the way round.
 */
export function nearWater(x, y) {
  for (let i = 0; i < 10; i += 1) {
    const a = (i / 10) * Math.PI * 2;
    if (isWater(x + Math.cos(a) * 44, y + Math.sin(a) * 44)) return true;
  }
  return false;
}

/** The mire is the boggy ring around the pond, a little wider than the water. */
function isMire(x, y) {
  return insideEllipse(x, y, { x: POND.x, y: POND.y, rx: POND.rx * 1.45, ry: POND.ry * 1.5 });
}

function isGrove(x, y) {
  return Math.hypot(x - GROVE.x, y - GROVE.y) <= GROVE.r;
}

/**
 * What land lies at (x, y). Edges wobble with the tile hash so no border is a
 * straight ruler line. Water wins over everything: the pond is the pond.
 */
export function biomeAt(x, y) {
  if (isWater(x, y)) return BIOME.MIRE;
  if (isGrove(x, y)) return BIOME.GROVE;
  if (isMire(x, y)) return BIOME.MIRE;
  const wobble = (tileHash(Math.floor(x / 130), Math.floor(y / 130)) - 0.5) * 90;
  if (x > WORLD_WIDTH * 0.68 + wobble) return BIOME.BOULDERFIELD;
  if (y < WORLD_HEIGHT * 0.3 + wobble || x < WORLD_WIDTH * 0.2 + wobble) return BIOME.PINEWOOD;
  return BIOME.MEADOW;
}

/** Ground colours per biome: [lit, shaded] pairs the renderer blends by daylight. */
export const GROUND_COLORS = {
  meadow: ['#567c3c', '#3c5c2b'],
  pinewood: ['#3d6034', '#2a4724'],
  boulderfield: ['#6f7268', '#53554c'],
  mire: ['#5c6b3a', '#44512c'],
  grove: ['#4d6b45', '#38543a'],
};

/** How thick each gather node grows in each biome (relative scatter weights). */
export const NODE_DENSITY = {
  pine: { meadow: 0.7, pinewood: 1.9, boulderfield: 0.25, mire: 0.5, grove: 1.1 },
  rock: { meadow: 0.6, pinewood: 0.5, boulderfield: 2.1, mire: 0.3, grove: 0.4 },
  bush: { meadow: 1.3, pinewood: 0.8, boulderfield: 0.3, mire: 1.0, grove: 0.9 },
  flax: { meadow: 1.4, pinewood: 0.3, boulderfield: 0.2, mire: 1.5, grove: 0.5 },
  shroom: { meadow: 0.15, pinewood: 0.7, boulderfield: 0.05, mire: 0.6, grove: 2.4 },
  crystal: { meadow: 0.05, pinewood: 0.2, boulderfield: 2.3, mire: 0.1, grove: 0.9 },
};
