const { randomInt } = require("node:crypto");
const { mergePuzzles, puzzleId, readCatalog, writeCatalog } = require("./import-puzzles.cjs");
const { countSolutions, DIFFICULTIES, generateSolution, ratePuzzle, shuffled } = require("./sudoku-solver.cjs");

function seededRandom(seed) {
  // Mulberry32 keeps the same candidate stream across Node versions.
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 2 ** 32;
  };
}

function generatePuzzles(catalog, difficulty, { count, seed, maxAttempts = 200 * count }) {
  if (!DIFFICULTIES.includes(difficulty)) throw new Error(`Unknown puzzle difficulty: ${difficulty}`);
  if (!Number.isSafeInteger(count) || count < 1) throw new Error("Count must be a positive integer");
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) {
    throw new Error("Seed must be an unsigned 32-bit integer");
  }
  if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1) {
    throw new Error("Attempt budget must be a positive integer");
  }

  const random = seededRandom(seed);
  const seen = new Set(Object.values(catalog).flatMap((bucket) => Object.keys(bucket)));
  const records = [];
  for (let attempt = 0; attempt < maxAttempts && records.length < count; attempt++) {
    const solution = generateSolution(random);
    const puzzle = [...solution];
    let blanks = 0;
    for (const cell of shuffled(puzzle.keys(), random)) {
      puzzle[cell] = 0;
      if (countSolutions(puzzle) !== 1) {
        puzzle[cell] = solution[cell];
        continue;
      }
      blanks++;
      if (difficulty === "easy" && blanks < 45) continue;
      if (ratePuzzle(puzzle, difficulty) !== difficulty) continue;

      const id = puzzleId(puzzle);
      if (seen.has(id)) continue;
      seen.add(id);
      records.push({ difficulty, puzzle, solution });
      break;
    }
  }
  if (records.length !== count) {
    throw new Error(`Generated ${records.length}/${count} ${difficulty} puzzles in ${maxAttempts} attempts (seed ${seed}); nothing was added`);
  }
  return records;
}

if (require.main === module) {
  const [difficulty, countArg, seedArg, extra] = process.argv.slice(2);
  if (!difficulty || !countArg || extra !== undefined) {
    throw new Error("Usage: npm run catalog:generate -- <easy|medium|hard|impossible> <count> [seed]");
  }
  const seed = seedArg === undefined ? randomInt(2 ** 32) : Number(seedArg);
  const catalog = readCatalog();
  const records = generatePuzzles(catalog, difficulty, { count: Number(countArg), seed });
  writeCatalog(mergePuzzles(catalog, records));
  console.log(`Added ${records.length} ${difficulty} puzzles (seed ${seed}).`);
}

module.exports = { generatePuzzles };
