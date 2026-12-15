const assert = require("node:assert/strict");
const test = require("node:test");
const { catalogPuzzle } = require("./game-fixture.cjs");

const { createInitialGame, gameReducer } = require("../src/utils/sudoku-game.ts");
const {
  createGameStorage,
  GAME_STORAGE_KEY,
  InvalidSavedGameError,
  parseSavedGame,
} = require("../src/utils/game-storage.ts");

test("saves and restores difficulty, clues, player entries and selection", async () => {
  const records = new Map();
  const store = createGameStorage({
    async getItem(key) { return records.get(key) ?? null; },
    async setItem(key, value) { records.set(key, value); },
  });
  assert.equal(await store.load(), null);
  const game = gameReducer(
    gameReducer(createInitialGame(catalogPuzzle()), { type: "select-cell", index: 1 }),
    { type: "enter-number", value: 5 },
  );
  await store.save(game);
  assert.deepEqual(await store.load(), game);
  assert.equal(JSON.parse(records.get(GAME_STORAGE_KEY)).version, 2);
});

test("rejects malformed, unsupported and inconsistent saved games", () => {
  const valid = createInitialGame(catalogPuzzle());
  const invalidCases = [
    "not json",
    JSON.stringify({ version: 3, game: valid }),
    JSON.stringify({ version: 1, game: { ...valid, difficulty: "unknown" } }),
    JSON.stringify({ version: 1, game: { ...valid, puzzle: valid.puzzle.slice(1) } }),
    JSON.stringify({ version: 1, game: { ...valid, entries: [1, ...valid.entries.slice(1)] } }),
    JSON.stringify({ version: 1, game: { ...valid, selectedCell: 0 } }),
    JSON.stringify({ version: 1, game: { ...valid, selectedCell: 81 } }),
    JSON.stringify({ version: 1, game: { ...valid, entries: [null, 10, ...valid.entries.slice(2)] } }),
  ];
  for (const saved of invalidCases) {
    assert.throws(() => parseSavedGame(saved), InvalidSavedGameError);
  }
  for (const game of [
    { ...valid, solution: Array(81).fill(1) },
    { ...valid, solution: null },
    { ...valid, completedPuzzleIds: ["not-a-hash"] },
    { ...valid, completedPuzzleIds: [valid.puzzleId, valid.puzzleId] },
    { ...valid, puzzleId: "not-a-hash" },
  ]) {
    assert.throws(() => parseSavedGame(JSON.stringify({ version: 2, game })), InvalidSavedGameError);
  }
});

test("migrates existing version-one saves without losing entries", () => {
  const { puzzle, entries, selectedCell, difficulty } = createInitialGame(catalogPuzzle());
  const legacy = { puzzle, entries: entries.map((entry, i) => i === 1 ? 5 : entry), selectedCell, difficulty };
  const migrated = parseSavedGame(JSON.stringify({ version: 1, game: legacy }));
  assert.deepEqual(migrated.entries, legacy.entries);
  assert.equal(migrated.solution, null);
  assert.equal(migrated.puzzleId, null);
  assert.deepEqual(migrated.completedPuzzleIds, []);
});

test("completed IDs survive saving, loading, reset and selecting a new puzzle", async () => {
  let serialized = null;
  const store = createGameStorage({
    async getItem() { return serialized; },
    async setItem(key, value) { serialized = value; },
  });
  let game = createInitialGame(catalogPuzzle());
  for (let index = 0; index < 81; index++) {
    if (game.puzzle[index] !== 0) continue;
    game = gameReducer(game, { type: "select-cell", index });
    game = gameReducer(game, { type: "enter-number", value: game.solution[index] });
  }
  await store.save(game);
  const loaded = await store.load();
  assert.deepEqual(loaded.completedPuzzleIds, [game.puzzleId]);
  const next = gameReducer(gameReducer(loaded, { type: "reset" }), {
    type: "new-game", puzzle: catalogPuzzle(1),
  });
  await store.save(next);
  assert.deepEqual((await store.load()).completedPuzzleIds, [game.puzzleId]);
});
test("does not write when loading fails", async () => {
  let writes = 0;
  const failure = new Error("storage unavailable");
  const store = createGameStorage({
    async getItem() { throw failure; },
    async setItem() { writes++; },
  });
  await assert.rejects(store.load(), failure);
  assert.equal(writes, 0);
});

test("serializes writes and continues after a failed save", async () => {
  let releaseFirst;
  const firstWait = new Promise((resolve) => { releaseFirst = resolve; });
  const writes = [];
  const store = createGameStorage({
    async getItem() { return writes.at(-1) ?? null; },
    async setItem(key, value) {
      if (writes.length === 0) await firstWait;
      writes.push(value);
    },
  });
  const firstGame = createInitialGame(catalogPuzzle());
  const secondGame = createInitialGame(catalogPuzzle(1));
  const first = store.save(firstGame);
  const second = store.save(secondGame);
  await Promise.resolve();
  assert.equal(writes.length, 0);
  releaseFirst();
  await Promise.all([first, second]);
  assert.equal(writes.length, 2);
  assert.deepEqual(await store.load(), secondGame);

  let attempts = 0;
  const recovering = createGameStorage({
    async getItem() { return null; },
    async setItem() {
      if (++attempts === 1) throw new Error("write failed");
    },
  });
  await assert.rejects(recovering.save(firstGame), /write failed/);
  await recovering.save(secondGame);
  assert.equal(attempts, 2);
});
