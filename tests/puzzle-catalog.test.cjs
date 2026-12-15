const assert = require("node:assert/strict");
const test = require("node:test");
const { createHash } = require("node:crypto");
const {
  packPuzzle,
  unpackPuzzle,
  pickPuzzle,
} = require("../src/utils/puzzle-catalog.ts");

const solution = [..."752814936814936752936752814528149367149367528367528149281493675493675281675281493"].map(Number);
const puzzle = [..."702810030800906002030050800508009060040360500307008040080400605003070080600201403"].map(Number);
const packed = () => packPuzzle(solution, puzzle);

test("packs the full solution and clue mask into 51 bytes represented by 68 base64 characters", () => {
  const value = packed();
  assert.equal(value.length, 68);
  assert.equal(Buffer.from(value, "base64").length, 51);
  assert.deepEqual(unpackPuzzle(value), { solution, puzzle });
});

test("rejects malformed, noncanonical and invalid puzzle data", () => {
  assert.throws(() => unpackPuzzle("!"), /packed/i);
  assert.throws(() => unpackPuzzle("A".repeat(68)), /solution/i);
  const value = packed();
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const invalidPadding = value.slice(0, -1) + alphabet[alphabet.indexOf(value.at(-1)) + 1];
  assert.throws(() => unpackPuzzle(invalidPadding), /padding/i);
  assert.throws(() => packPuzzle(solution, [1, ...puzzle.slice(1)]), /clue/i);
});

test("random selection excludes completed IDs across reloads and prefers a different active puzzle", () => {
  const catalog = { easy: { first: packed(), second: packed(), third: packed() }, medium: {}, hard: {}, impossible: {} };
  assert.equal(pickPuzzle(catalog, "easy", [], null, () => 0).id, "first");
  assert.equal(pickPuzzle(catalog, "easy", [], null, () => 0.99).id, "third");
  assert.equal(pickPuzzle(catalog, "easy", ["first"], "second", () => 0).id, "third");
  assert.equal(pickPuzzle(catalog, "easy", ["first", "third"], "second", () => 0).id, "second");
  assert.equal(pickPuzzle(catalog, "easy", ["first", "second", "third"]), null);
  assert.equal(pickPuzzle(catalog, "hard", []), null);
});

test("the bundled catalog has uniquely solvable puzzles rated for each difficulty", () => {
  const catalog = require("../src/data/puzzles.json");
  const { countSolutions, ratePuzzle } = require("../scripts/sudoku-solver.cjs");
  const seen = new Set();
  for (const [difficulty, puzzles] of Object.entries(catalog)) {
    assert.ok(Object.keys(puzzles).length > 0, `missing ${difficulty} puzzles`);
    for (const [id, value] of Object.entries(puzzles)) {
      const { solution, puzzle } = unpackPuzzle(value);
      assert.equal(id, createHash("sha256").update(puzzle.join("")).digest("hex"));
      assert.ok(!seen.has(id));
      seen.add(id);
      assert.equal(countSolutions(puzzle), 1);
      assert.equal(ratePuzzle(puzzle), difficulty);
      assert.deepEqual(puzzle.map((digit, i) => digit || solution[i]), solution);
    }
  }
});

test("catalog import appends verified puzzles and deduplicates across difficulty levels", () => {
  const { mergePuzzles } = require("../scripts/import-puzzles.cjs");
  const empty = { easy: {}, medium: {}, hard: {}, impossible: {} };
  const input = { difficulty: "easy", solution, puzzle };
  const first = mergePuzzles(empty, [input]);
  assert.equal(Object.keys(first.easy).length, 1);
  assert.deepEqual(empty.easy, {});
  assert.deepEqual(mergePuzzles(first, [{ ...input, difficulty: "hard" }]), first);
  assert.throws(() => mergePuzzles(empty, [{ ...input, difficulty: "hard" }]), /rated easy/i);
  assert.throws(() => mergePuzzles(empty, [{ ...input, puzzle: Array(81).fill(0) }]), /one solution/i);
  assert.throws(() => mergePuzzles(empty, [{ ...input, solution: Array(81).fill(1) }]), /solution/i);
  assert.throws(() => mergePuzzles(empty, [{ ...input, puzzle: solution }]), /empty cell/i);
});

test("a seed reproduces a puzzle, but rerunning against the catalog adds a different one", () => {
  const { generatePuzzles } = require("../scripts/generate-puzzles.cjs");
  const { mergePuzzles } = require("../scripts/import-puzzles.cjs");
  const { countSolutions, ratePuzzle } = require("../scripts/sudoku-solver.cjs");
  const empty = { easy: {}, medium: {}, hard: {}, impossible: {} };
  const options = { count: 1, seed: 42 };
  const first = generatePuzzles(empty, "medium", options);
  assert.deepEqual(generatePuzzles(empty, "medium", options), first);
  const existing = mergePuzzles(empty, first);
  const second = generatePuzzles(existing, "medium", options);
  const merged = mergePuzzles(existing, second);
  assert.equal(Object.keys(merged.medium).length, 2);
  for (const record of [...first, ...second]) {
    assert.equal(countSolutions(record.puzzle), 1);
    assert.equal(ratePuzzle(record.puzzle, "easy"), null);
    assert.equal(ratePuzzle(record.puzzle), "medium");
  }
});

test("generation reports failure when its attempt budget cannot fill the request", () => {
  const { generatePuzzles } = require("../scripts/generate-puzzles.cjs");
  const empty = { easy: {}, medium: {}, hard: {}, impossible: {} };
  assert.throws(
    () => generatePuzzles(empty, "hard", { count: 2, seed: 42, maxAttempts: 1 }),
    /hard.*1 attempt/i,
  );
});
