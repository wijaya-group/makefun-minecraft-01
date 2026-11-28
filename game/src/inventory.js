// What the explorer carries: nine pockets in a hotbar, one selected, and a tally of every block
// kind mined so the same block can be put back. Nothing leaves the pockets without a place to go.
import { HOTBAR, STARTING_BLOCKS } from './config.js';

export function createInventory() {
  const counts = {};
  for (const id of HOTBAR) counts[id] = STARTING_BLOCKS[id] ?? 0;
  const state = { slot: 0, lastGained: null, gainedAt: 0 };

  function countOf(id) {
    return counts[id] ?? 0;
  }

  function add(id, amount = 1) {
    if (!(id in counts)) counts[id] = 0;
    counts[id] += amount;
    state.lastGained = id;
    state.gainedAt = performance.now();
    return counts[id];
  }

  function take(id, amount = 1) {
    if (countOf(id) < amount) return false;
    counts[id] -= amount;
    return true;
  }

  function select(index) {
    if (index < 0 || index >= HOTBAR.length) return state.slot;
    state.slot = index;
    return state.slot;
  }

  function selected() {
    return HOTBAR[state.slot];
  }

  function canPlace() {
    return countOf(selected()) > 0;
  }

  function cycle(direction) {
    return select((state.slot + direction + HOTBAR.length) % HOTBAR.length);
  }

  return { state, counts, add, take, select, selected, canPlace, countOf, cycle };
}
