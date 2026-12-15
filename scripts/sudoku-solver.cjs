const DIFFICULTIES = ["easy", "medium", "hard", "impossible"];
const CELLS = Array.from({ length: 81 }, (_, index) => index);
const DIGITS = Array.from({ length: 9 }, (_, index) => 1 << index);
const FULL = (1 << 9) - 1;
const SIZE = new Uint8Array(FULL + 1);
for (let mask = 1; mask <= FULL; mask++) SIZE[mask] = 1 + SIZE[mask & (mask - 1)];

const CELL_UNITS = CELLS.map((cell) => {
  const row = Math.floor(cell / 9);
  const column = cell % 9;
  return [row, 9 + column, 18 + Math.floor(row / 3) * 3 + Math.floor(column / 3)];
});
const UNITS = Array.from({ length: 27 }, (_, unit) =>
  CELLS.filter((cell) => CELL_UNITS[cell].includes(unit)),
);
const PEERS = CELL_UNITS.map((units, cell) =>
  [...new Set(units.flatMap((unit) => UNITS[unit]))].filter((peer) => peer !== cell),
);

function shuffled(values, random) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function readClues(puzzle) {
  if (
    puzzle.length !== CELLS.length ||
    CELLS.some((cell) => !Number.isInteger(puzzle[cell]) || puzzle[cell] < 0 || puzzle[cell] > 9)
  ) {
    throw new Error("Expected an 81-cell Sudoku grid with digits from 0 to 9");
  }
  const used = new Uint16Array(27);
  const empty = [];
  for (const cell of CELLS) {
    const digit = puzzle[cell];
    if (digit === 0) {
      empty.push(cell);
      continue;
    }
    const bit = DIGITS[digit - 1];
    for (const unit of CELL_UNITS[cell]) {
      if (used[unit] & bit) return null;
      used[unit] |= bit;
    }
  }
  return { used, empty };
}

function candidates(used, cell) {
  const [row, column, box] = CELL_UNITS[cell];
  return FULL & ~(used[row] | used[column] | used[box]);
}

function search(puzzle, limit, random) {
  const clues = readClues(puzzle);
  if (clues === null) return { count: 0, solution: null };
  const { used, empty } = clues;
  const board = [...puzzle];
  let count = 0;
  let solution = null;

  function visit(depth) {
    if (depth === empty.length) {
      count++;
      if (random) solution = [...board];
      return;
    }
    let best = depth;
    let options = candidates(used, empty[depth]);
    for (let index = depth + 1; index < empty.length && SIZE[options] > 1; index++) {
      const mask = candidates(used, empty[index]);
      if (SIZE[mask] < SIZE[options]) {
        best = index;
        options = mask;
      }
    }
    if (options === 0) return;

    const cell = empty[best];
    const first = empty[depth];
    empty[depth] = cell;
    empty[best] = first;
    const [row, column, box] = CELL_UNITS[cell];
    const order = random && SIZE[options] > 1
      ? shuffled(DIGITS.filter((bit) => options & bit), random)
      : DIGITS;
    for (const bit of order) {
      if (!(options & bit)) continue;
      board[cell] = 32 - Math.clz32(bit);
      used[row] |= bit;
      used[column] |= bit;
      used[box] |= bit;
      visit(depth + 1);
      used[row] ^= bit;
      used[column] ^= bit;
      used[box] ^= bit;
      if (count === limit) break;
    }
    empty[depth] = first;
    empty[best] = cell;
  }

  visit(0);
  return { count, solution };
}

function countSolutions(puzzle) {
  return search(puzzle, 2).count;
}

function generateSolution(random) {
  const { solution } = search(CELLS.map(() => 0), 1, random);
  if (solution === null) throw new Error("Could not generate a solved grid");
  return solution;
}

function place({ board, masks }, cell, bit) {
  board[cell] = 32 - Math.clz32(bit);
  masks[cell] = 0;
  for (const peer of PEERS[cell]) masks[peer] &= ~bit;
}

function applySingle(state) {
  const { board, masks } = state;
  for (const cell of CELLS) {
    if (board[cell]) continue;
    const mask = masks[cell];
    if (mask === 0) return -1;
    if (SIZE[mask] === 1) {
      place(state, cell, mask);
      return 1;
    }
  }
  for (const unit of UNITS) {
    let placed = 0;
    let seen = 0;
    let repeated = 0;
    for (const cell of unit) {
      if (board[cell]) placed |= DIGITS[board[cell] - 1];
      repeated |= seen & masks[cell];
      seen |= masks[cell];
    }
    if ((placed | seen) !== FULL) return -1;
    const unique = seen & ~repeated;
    if (unique) {
      const bit = unique & -unique;
      place(state, unit.find((cell) => masks[cell] & bit), bit);
      return 1;
    }
  }
  return 0;
}

function applyLockedCandidates({ masks }) {
  for (const [unit, cells] of UNITS.entries()) {
    for (const bit of DIGITS) {
      const positions = cells.filter((cell) => masks[cell] & bit);
      if (positions.length < 2) continue;
      for (const other of CELL_UNITS[positions[0]]) {
        if (other === unit || !positions.every((cell) => CELL_UNITS[cell].includes(other))) continue;
        const targets = UNITS[other].filter((cell) =>
          (masks[cell] & bit) && !CELL_UNITS[cell].includes(unit),
        );
        if (!targets.length) continue;
        for (const cell of targets) masks[cell] &= ~bit;
        return true;
      }
    }
  }
  return false;
}

// Find k nonempty masks whose union contains exactly k bits.
function findSubset(masks, size, apply) {
  function visit(start, remaining, selected, union) {
    if (remaining === 0) return SIZE[union] === size && apply(selected, union);
    for (let index = start; index <= masks.length - remaining; index++) {
      const next = union | masks[index];
      if (masks[index] && SIZE[next] <= size &&
          visit(index + 1, remaining - 1, selected | (1 << index), next)) return true;
    }
    return false;
  }
  return visit(0, size, 0, 0);
}

function applySubsets({ masks }, size) {
  for (const unit of UNITS) {
    if (findSubset(unit.map((cell) => masks[cell]), size, (positions, digits) => {
      let changed = false;
      for (const [index, cell] of unit.entries()) {
        if (!(positions & (1 << index)) && (masks[cell] & digits)) {
          masks[cell] &= ~digits;
          changed = true;
        }
      }
      return changed;
    })) return true;

    const digitPositions = DIGITS.map((bit) => positionsFor(unit, masks, bit));
    if (findSubset(digitPositions, size, (digits, positions) => {
      let changed = false;
      for (const [index, cell] of unit.entries()) {
        if ((positions & (1 << index)) && (masks[cell] & ~digits)) {
          masks[cell] &= digits;
          changed = true;
        }
      }
      return changed;
    })) return true;
  }
  return false;
}

function positionsFor(unit, masks, bit) {
  return unit.reduce((positions, cell, index) =>
    positions | ((masks[cell] & bit) ? 1 << index : 0), 0);
}

function applyFish({ masks }, size) {
  for (const offset of [0, 9]) {
    const lines = UNITS.slice(offset, offset + 9);
    for (const bit of DIGITS) {
      if (findSubset(lines.map((line) => positionsFor(line, masks, bit)), size, (base, cover) => {
        let changed = false;
        for (const [index, line] of lines.entries()) {
          if (base & (1 << index)) continue;
          for (const [cross, cell] of line.entries()) {
            if ((cover & (1 << cross)) && (masks[cell] & bit)) {
              masks[cell] &= ~bit;
              changed = true;
            }
          }
        }
        return changed;
      })) return true;
    }
  }
  return false;
}

function applyXYWing({ masks }) {
  for (const pivot of CELLS) {
    if (SIZE[masks[pivot]] !== 2) continue;
    const wings = PEERS[pivot].filter((cell) =>
      SIZE[masks[cell]] === 2 && SIZE[masks[cell] & masks[pivot]] === 1,
    );
    for (const [index, left] of wings.entries()) {
      const outside = masks[left] & ~masks[pivot];
      for (const right of wings.slice(index + 1)) {
        if (masks[left] === masks[right] || (masks[right] & ~masks[pivot]) !== outside) continue;
        const targets = PEERS[left].filter((cell) =>
          (masks[cell] & outside) && PEERS[right].includes(cell),
        );
        if (!targets.length) continue;
        for (const cell of targets) masks[cell] &= ~outside;
        return true;
      }
    }
  }
  return false;
}

function applyForcingChain({ board, masks }) {
  for (const cell of CELLS) {
    for (const bit of DIGITS) {
      if (!(masks[cell] & bit)) continue;
      const trial = { board: [...board], masks: masks.slice() };
      trial.masks[cell] = bit;
      let result = applySingle(trial);
      while (result > 0) result = applySingle(trial);
      if (result === -1) {
        masks[cell] &= ~bit;
        return true;
      }
    }
  }
  return false;
}

const ELIMINATIONS = [
  null,
  (state) => applyLockedCandidates(state) || applySubsets(state, 2),
  (state) => applySubsets(state, 3) || applySubsets(state, 4) || applyFish(state, 2),
  (state) => applyFish(state, 3) || applyXYWing(state) || applyForcingChain(state),
];

function ratePuzzle(puzzle, maximum = "impossible") {
  const cap = DIFFICULTIES.indexOf(maximum);
  if (cap === -1) throw new Error(`Unknown puzzle difficulty: ${maximum}`);
  const clues = readClues(puzzle);
  if (clues === null) return null;
  const state = { board: [...puzzle], masks: new Uint16Array(CELLS.length) };
  for (const cell of clues.empty) state.masks[cell] = candidates(clues.used, cell);

  let hardest = 0;
  while (state.board.includes(0)) {
    const single = applySingle(state);
    if (single === -1) return null;
    if (single === 1) continue;
    let tier = 1;
    while (tier <= cap && !ELIMINATIONS[tier](state)) tier++;
    if (tier > cap) return null;
    hardest = Math.max(hardest, tier);
  }
  return DIFFICULTIES[hardest];
}

module.exports = { countSolutions, DIFFICULTIES, generateSolution, ratePuzzle, shuffled };
