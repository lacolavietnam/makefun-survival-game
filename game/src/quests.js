// Mosslight Hollow — the way out, written as a chain of four errands. Enduring
// seven nights is one ending; the beacon is the other, and it asks more of
// you: a home worth signalling from, the sparkshards that make a beacon burn
// bright enough to be seen, the beacon itself, and one hard night holding
// its light while the whole pack comes to see it too. The HUD prints this
// chain down the left of the screen; this file owns its steps and its order.
import { BEACON } from './config.js';

export const QUEST_STEPS = [
  {
    id: 'hearth',
    title: 'Make a home',
    detail: 'Raise a campfire and a shelter',
    done: (state) => hasStructure(state, 'campfire') && hasStructure(state, 'shelter'),
    progress: (state) => {
      const parts = [hasStructure(state, 'campfire'), hasStructure(state, 'shelter')];
      return `${parts.filter(Boolean).length}/2 raised`;
    },
  },
  {
    id: 'shards',
    title: 'Gather sparkshards',
    detail: 'Crack the pale crystals of the stone country',
    done: (state) => state.stats.shardsGathered >= BEACON.shardsNeeded,
    progress: (state) => `${Math.min(state.stats.shardsGathered, BEACON.shardsNeeded)}/${BEACON.shardsNeeded} shards`,
  },
  {
    id: 'raise',
    title: 'Raise the beacon',
    detail: 'Build the Signal Beacon from the B menu',
    done: (state) => hasStructure(state, 'beacon'),
    progress: (state) => (hasStructure(state, 'beacon') ? 'standing' : 'not built'),
  },
  {
    id: 'signal',
    title: 'Hold the signal night',
    detail: 'Light the beacon (F beside it) and live till dawn',
    done: (state) => state.quest.signalHeld,
    progress: (state) => {
      if (state.quest.signalHeld) return 'held!';
      if (state.quest.beaconLitTonight) return 'burning!';
      return 'dark';
    },
  },
];

function hasStructure(state, type) {
  return state.structures.some((s) => s.type === type);
}

/** A fresh chain: no step done, the first one waiting. */
export function createQuest() {
  return { stepIndex: 0, beaconLitTonight: false, signalHeld: false, rescued: false };
}

/** The step the traveller is on, or null when the chain is complete. */
export function currentStep(state) {
  return QUEST_STEPS[state.quest.stepIndex] ?? null;
}

/**
 * Re-read the world against the chain. Returns the step that just closed, or
 * null — the world turns that into a banner, a chime and a ring of sparks.
 * Steps close strictly in order: shards gathered before the hearth is raised
 * still count, because the errand was the gathering, not the sequence.
 */
export function advanceQuest(state) {
  const step = currentStep(state);
  if (!step) return null;
  if (!step.done(state)) return null;
  state.quest.stepIndex += 1;
  return step;
}

/** Short lines for the end screens: how far the chain got, in words. */
export function questSummary(state) {
  const done = state.quest.stepIndex;
  if (state.quest.rescued) return 'The beacon burned all night — and at dawn, they came.';
  if (done >= QUEST_STEPS.length) return 'The beacon chain is complete.';
  if (done === 0) return 'The beacon was never begun.';
  return `Beacon chain: ${done} of ${QUEST_STEPS.length} errands done (${QUEST_STEPS[done - 1].title.toLowerCase()} last).`;
}
