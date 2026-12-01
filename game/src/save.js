// Mosslight Hollow — the hollow remembers. At every dawn the run is written
// into the browser's local storage: the seed that grew this hollow, the day,
// the pack on your back, every structure standing, the quest chain's place.
// The title screen offers it back as "Continue". Nothing here touches the
// network; a private window simply forgets, and the game shrugs and plays on.
import { SAVE_KEY } from './config.js';

const SAVE_VERSION = 3;

/** The plain-data heart of a run, lifted out of the live state. */
function snapshot(state, seed) {
  const p = state.player;
  return {
    version: SAVE_VERSION,
    seed,
    day: state.day,
    timeOfDay: state.timeOfDay,
    player: {
      x: p.x, y: p.y, hp: p.hp, hunger: p.hunger, thirst: p.thirst, warmth: p.warmth,
      facing: p.facing, hasSpear: p.hasSpear, hasAxe: p.hasAxe,
    },
    inventory: { ...state.inventory },
    structures: state.structures.map((s) => ({
      type: s.type, x: s.x, y: s.y, lit: s.lit, flicker: s.flicker,
      armed: s.armed, hasMeat: s.hasMeat,
    })),
    nodeStates: state.nodes.map((n) => ({ active: n.active, hits: n.hits })),
    stats: { ...state.stats },
    quest: { ...state.quest },
    weather: state.weather,
  };
}

/** Write the run down. Called at dawn, and whenever the game pauses. */
export function saveRun(state, seed) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(snapshot(state, seed)));
    return true;
  } catch {
    return false; // storage refused: the run lives in memory only
  }
}

/** Read a saved run back, or null when there is none worth trusting. */
export function loadRun() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== SAVE_VERSION || !Number.isInteger(data.seed)) return null;
    if (!data.player || !data.inventory || !Array.isArray(data.structures)) return null;
    return data;
  } catch {
    return null;
  }
}

/** Forget the saved run — the run ended, one way or the other. */
export function clearRun() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing to forget in a storage that never remembered.
  }
}

/**
 * Pour a saved run back into a freshly grown world of the same seed. The
 * world's own objects are refilled in place (its closures keep their grip);
 * the node layout is the seed's own, so only each node's wear is restored.
 */
export function restoreRun(world, data) {
  const state = world.state;
  state.day = data.day;
  state.timeOfDay = data.timeOfDay;
  state.stats.nightsSurvived = data.day - 1;
  const p = state.player;
  p.x = data.player.x;
  p.y = data.player.y;
  p.hp = data.player.hp;
  p.hunger = data.player.hunger;
  p.thirst = data.player.thirst ?? p.thirst;
  p.warmth = data.player.warmth ?? p.warmth;
  p.facing = data.player.facing ?? 1;
  p.hasSpear = Boolean(data.player.hasSpear);
  p.hasAxe = Boolean(data.player.hasAxe);
  Object.assign(state.inventory, data.inventory);
  state.structures = data.structures.map((s) => ({ ...s }));
  data.nodeStates?.forEach((saved, i) => {
    const node = state.nodes[i];
    if (!node) return;
    node.active = saved.active;
    node.hits = saved.hits;
    node.respawn = saved.active ? 0 : 20;
  });
  Object.assign(state.stats, data.stats);
  Object.assign(state.quest, data.quest);
  state.weather = data.weather ?? 'clear';
  state.rain = state.weather === 'rain' || state.weather === 'storm' ? 1 : 0;
  state.fog = state.weather === 'fog' ? 0.8 : 0;
  state.wolves = [];
  state.rabbits = [];
  state.messages = [];
  world.addMessage(`Day ${state.day} — the hollow gives your camp back. The way out is still yours to make.`);
}
