import { isSolved } from "./sudoku.ts";
import type { Difficulty } from "./sudoku-game";

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

export type PuzzleCatalog = Record<Difficulty, Record<string, string>>;
export type CatalogPuzzle = {
  id: string;
  difficulty: Difficulty;
  solution: readonly number[];
  puzzle: readonly number[];
};

export function packPuzzle(solution: readonly number[], puzzle: readonly number[]): string {
  if (!isSolved(solution)) throw new Error("Invalid puzzle solution");
  if (
    puzzle.length !== 81 ||
    Array.from(puzzle).some((digit, index) => digit !== 0 && digit !== solution[index])
  ) {
    throw new Error("Puzzle clues must agree with the solution");
  }
  const bits =
    solution.map((digit) => digit.toString(2).padStart(4, "0")).join("") +
    puzzle.map((digit) => digit === 0 ? "0" : "1").join("") +
    "000";
  let encoded = "";
  for (let offset = 0; offset < bits.length; offset += 6) {
    encoded += BASE64[parseInt(bits.slice(offset, offset + 6), 2)];
  }
  return encoded;
}

export function unpackPuzzle(packed: string): Pick<CatalogPuzzle, "solution" | "puzzle"> {
  if (!/^[A-Za-z0-9+/]{68}$/.test(packed)) throw new Error("Invalid packed puzzle");
  const bits = Array.from(packed, (char) =>
    BASE64.indexOf(char).toString(2).padStart(6, "0"),
  ).join("");
  if (bits.slice(405) !== "000") throw new Error("Invalid packed puzzle padding");
  const solution = Array.from({ length: 81 }, (_, index) =>
    parseInt(bits.slice(index * 4, index * 4 + 4), 2),
  );
  const puzzle = solution.map((digit, index) => bits[324 + index] === "1" ? digit : 0);
  packPuzzle(solution, puzzle);
  return { solution, puzzle };
}

export function pickPuzzle(
  catalog: PuzzleCatalog,
  difficulty: Difficulty,
  completedIds: readonly string[],
  currentId: string | null = null,
  random: () => number = Math.random,
): CatalogPuzzle | null {
  const completed = new Set(completedIds);
  const available = Object.keys(catalog[difficulty]).filter((id) => !completed.has(id));
  const others = available.filter((id) => id !== currentId);
  const choices = others.length > 0 ? others : available;
  if (choices.length === 0) return null;
  const id = choices[Math.floor(random() * choices.length)];
  return { id, difficulty, ...unpackPuzzle(catalog[difficulty][id]) };
}
