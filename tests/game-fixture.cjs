const catalog = require("../src/data/puzzles.json");
const { unpackPuzzle } = require("../src/utils/puzzle-catalog.ts");

function catalogPuzzle(index = 0) {
  const [id, packed] = Object.entries(catalog.easy)[index];
  return { id, difficulty: "easy", ...unpackPuzzle(packed) };
}

module.exports = { catalogPuzzle };
