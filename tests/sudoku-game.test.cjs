const assert = require("node:assert/strict");
const test = require("node:test");
const { catalogPuzzle } = require("./game-fixture.cjs");
const { createInitialGame, gameReducer, isGameSolved } = require("../src/utils/sudoku-game.ts");

test("selects an editable cell and enters or replaces its value without changing clues", () => {
  const initial = createInitialGame(catalogPuzzle());
  const index = initial.puzzle.indexOf(0);
  const selected = gameReducer(initial, { type: "select-cell", index });
  const entered = gameReducer(selected, { type: "enter-number", value: 5 });
  const replaced = gameReducer(entered, { type: "enter-number", value: 9 });
  assert.equal(entered.entries[index], 5);
  assert.equal(replaced.entries[index], 9);
  assert.equal(initial.entries[index], null);
  const clue = initial.puzzle.findIndex((digit) => digit !== 0);
  assert.strictEqual(gameReducer(initial, { type: "select-cell", index: clue }), initial);
  assert.strictEqual(gameReducer(initial, { type: "enter-number", value: 5 }), initial);
});

test("completion compares the saved solution and records its hash exactly once", () => {
  let state = createInitialGame(catalogPuzzle());
  const empty = state.puzzle.flatMap((digit, index) => digit === 0 ? [index] : []);
  for (const index of empty.slice(0, -1)) {
    state = gameReducer(state, { type: "select-cell", index });
    state = gameReducer(state, { type: "enter-number", value: state.solution[index] });
  }
  const last = empty.at(-1);
  state = gameReducer(state, { type: "select-cell", index: last });
  state = gameReducer(state, { type: "enter-number", value: state.solution[last] % 9 + 1 });
  assert.equal(isGameSolved(state), false);
  assert.deepEqual(state.completedPuzzleIds, []);
  state = gameReducer(state, { type: "enter-number", value: state.solution[last] });
  assert.equal(isGameSolved(state), true);
  assert.deepEqual(state.completedPuzzleIds, [state.puzzleId]);
  state = gameReducer(state, { type: "enter-number", value: state.solution[last] });
  assert.deepEqual(state.completedPuzzleIds, [state.puzzleId]);
  const reset = gameReducer(state, { type: "reset" });
  assert.equal(isGameSolved(reset), false);
  assert.deepEqual(reset.completedPuzzleIds, state.completedPuzzleIds);
  assert.strictEqual(reset.puzzle, state.puzzle);
  assert.strictEqual(reset.solution, state.solution);
  assert.ok(reset.entries.every((entry) => entry === null));
});

test("new game keeps completion history and receives its random choice outside the reducer", () => {
  const first = catalogPuzzle();
  const initial = { ...createInitialGame(first), completedPuzzleIds: [first.id] };
  const nextPuzzle = catalogPuzzle(1);
  const next = gameReducer(initial, { type: "new-game", puzzle: nextPuzzle });
  assert.equal(next.puzzleId, nextPuzzle.id);
  assert.deepEqual(next.solution, nextPuzzle.solution);
  assert.deepEqual(next.completedPuzzleIds, [first.id]);
  assert.equal(next.selectedCell, null);
  assert.ok(next.entries.every((entry) => entry === null));
  assert.throws(() => gameReducer(next, { type: "new-game", puzzle: first }), /completed/i);
});

test("rejects invalid indices and numbers", () => {
  const initial = createInitialGame(catalogPuzzle());
  for (const index of [-1, 81, 1.5]) {
    assert.throws(() => gameReducer(initial, { type: "select-cell", index }), RangeError);
  }
  for (const value of [0, 10, 1.5]) {
    assert.throws(() => gameReducer(initial, { type: "enter-number", value }), RangeError);
  }
});
