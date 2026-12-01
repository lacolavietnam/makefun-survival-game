// Mosslight Hollow — the build & craft book: what can be raised or made, what
// it costs, and what it does once it stands. The world spends from this book;
// the build menu prints it; the renderer draws what it names. The last entry
// is the point of the whole game: the beacon that calls the rescue down.
export const BUILD_BOOK = [
  {
    id: 'campfire', kind: 'structure', label: 'Campfire',
    cost: { wood: 5, stone: 3 },
    hint: 'a ring of light wolves will not cross; heals and cooks',
  },
  {
    id: 'torch', kind: 'structure', label: 'Torch',
    cost: { wood: 2, fiber: 1 },
    hint: 'a smaller ring of light, cheap and quick',
  },
  {
    id: 'fence', kind: 'structure', label: 'Stone fence',
    cost: { stone: 3 },
    hint: 'wolves cannot pass it — wall off your camp',
  },
  {
    id: 'shelter', kind: 'structure', label: 'Shelter',
    cost: { wood: 8, stone: 4 },
    hint: 'a safe lee: mend faster, wolves keep away',
  },
  {
    id: 'spear', kind: 'craft', label: 'Spear',
    cost: { wood: 3, stone: 2, fiber: 1 },
    hint: 'longer reach, double strike damage',
  },
  {
    id: 'axe', kind: 'craft', label: 'Stone axe',
    cost: { wood: 2, stone: 3 },
    hint: 'work nodes in half the hits',
  },
  {
    id: 'snare', kind: 'structure', label: 'Snare trap',
    cost: { wood: 1, fiber: 2 },
    hint: 'catches a wandering rabbit: free meat',
  },
  {
    id: 'beacon', kind: 'structure', label: 'Signal Beacon',
    cost: { wood: 10, stone: 8, shard: 5 },
    hint: 'the way out: light it (F) and hold one night — rescue at dawn',
  },
];

/** The book entry for an id, or null. */
export function buildEntry(id) {
  return BUILD_BOOK.find((entry) => entry.id === id) ?? null;
}

/** Can this inventory pay this cost? */
export function canAfford(inventory, cost) {
  return Object.entries(cost).every(([item, amount]) => (inventory[item] ?? 0) >= amount);
}

/** Take the cost out of the inventory (call only after canAfford). */
export function payCost(inventory, cost) {
  for (const [item, amount] of Object.entries(cost)) inventory[item] -= amount;
}

/** "5 wood · 3 stone" — the cost line the build menu prints. */
export function costText(cost) {
  return Object.entries(cost).map(([item, amount]) => `${amount} ${item}`).join(' · ');
}

/** Does the traveller already carry this craft (spear/axe are one each)? */
export function alreadyCarries(player, id) {
  if (id === 'spear') return player.hasSpear;
  if (id === 'axe') return player.hasAxe;
  return false;
}
