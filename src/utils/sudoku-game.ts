import type { CatalogPuzzle } from "./puzzle-catalog";
import { isSolved } from "./sudoku.ts";

export type Difficulty = "easy" | "medium" | "hard" | "impossible";

export type GameState = {
  puzzleId: string | null;
  solution: readonly number[] | null;
  completedPuzzleIds: readonly string[];
  difficulty: Difficulty;
  puzzle: readonly number[];
  entries: readonly (number | null)[];
  selectedCell: number | null;
};

export type GameAction =
  | { type: "select-cell"; index: number }
  | { type: "enter-number"; value: number }
  | { type: "reset" }
  | { type: "new-game"; puzzle: CatalogPuzzle };

export function createInitialGame(
  puzzle: CatalogPuzzle,
  completedPuzzleIds: readonly string[] = [],
): GameState {
  if (completedPuzzleIds.includes(puzzle.id)) throw new Error("Puzzle is already completed");
  return {
    puzzleId: puzzle.id,
    solution: puzzle.solution,
    completedPuzzleIds,
    difficulty: puzzle.difficulty,
    puzzle: puzzle.puzzle,
    entries: Array(81).fill(null),
    selectedCell: null,
  };
}

export function isGameSolved(state: Pick<GameState, "puzzle" | "entries" | "solution">): boolean {
  if (state.solution === null) {
    return isSolved(state.puzzle.map((clue, index) => clue || state.entries[index]));
  }
  return state.solution.every((digit, index) =>
    (state.puzzle[index] || state.entries[index]) === digit,
  );
}

export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case "select-cell":
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= state.puzzle.length) {
        throw new RangeError("Cell index is outside the puzzle");
      }
      if (state.puzzle[action.index] !== 0 || state.selectedCell === action.index) {
        return state;
      }
      return { ...state, selectedCell: action.index };

    case "enter-number": {
      if (!Number.isInteger(action.value) || action.value < 1 || action.value > 9) {
        throw new RangeError("Sudoku entries must be integers from 1 to 9");
      }
      if (state.selectedCell === null || state.puzzle[state.selectedCell] !== 0) {
        return state;
      }
      const next = {
        ...state,
        entries: state.entries.map((entry, index) =>
          index === state.selectedCell ? action.value : entry,
        ),
      };
      if (
        next.puzzleId !== null &&
        !next.completedPuzzleIds.includes(next.puzzleId) &&
        isGameSolved(next)
      ) {
        return { ...next, completedPuzzleIds: [...next.completedPuzzleIds, next.puzzleId] };
      }
      return next;
    }

    case "reset":
      return {
        ...state,
        entries: Array(state.puzzle.length).fill(null),
        selectedCell: null,
      };

    case "new-game":
      return createInitialGame(action.puzzle, state.completedPuzzleIds);
  }
}
