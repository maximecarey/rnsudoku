const { createHash } = require("node:crypto");
const { readFileSync, writeFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { packPuzzle, unpackPuzzle } = require("../src/utils/puzzle-catalog.ts");
const { countSolutions, DIFFICULTIES, ratePuzzle } = require("./sudoku-solver.cjs");

const CATALOG_PATH = resolve(__dirname, "../src/data/puzzles.json");

function puzzleId(puzzle) {
  return createHash("sha256").update(puzzle.join("")).digest("hex");
}

function mergePuzzles(catalog, records) {
  const result = structuredClone(catalog);
  const seen = new Set();
  for (const puzzles of Object.values(result)) {
    for (const [id, packed] of Object.entries(puzzles)) {
      const { puzzle } = unpackPuzzle(packed);
      const expected = puzzleId(puzzle);
      if (expected !== id || seen.has(id)) throw new Error("Invalid or duplicate catalog ID");
      seen.add(id);
    }
  }
  for (const { difficulty, puzzle, solution } of records) {
    if (!DIFFICULTIES.includes(difficulty)) {
      throw new Error("Unknown puzzle difficulty");
    }
    const packed = packPuzzle(solution, puzzle);
    if (!puzzle.includes(0)) throw new Error("A puzzle must have at least one empty cell");
    const id = puzzleId(puzzle);
    if (seen.has(id)) continue;
    if (countSolutions(puzzle) !== 1) throw new Error("Puzzle must have exactly one solution");
    const rating = ratePuzzle(puzzle);
    if (rating !== difficulty) {
      throw new Error(`Puzzle ${id} is rated ${rating ?? "unrated"}, not ${difficulty}`);
    }
    result[difficulty][id] = packed;
    seen.add(id);
  }
  return result;
}

function readCatalog() {
  return JSON.parse(readFileSync(CATALOG_PATH, "utf8"));
}

function writeCatalog(catalog) {
  writeFileSync(CATALOG_PATH, JSON.stringify(catalog, null, 2) + "\n");
}

if (require.main === module) {
  const input = process.argv[2];
  if (!input) throw new Error("Usage: npm run catalog:import -- path/to/puzzles.json");
  const records = JSON.parse(readFileSync(resolve(input), "utf8"));
  writeCatalog(mergePuzzles(readCatalog(), records));
  console.log("Catalog verified and updated.");
}

module.exports = { mergePuzzles, puzzleId, readCatalog, writeCatalog };
