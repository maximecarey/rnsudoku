import type { GameState } from "./sudoku-game";
import { isGameSolved } from "./sudoku-game.ts";
import { isSolved } from "./sudoku.ts";

export const GAME_STORAGE_KEY = "@rnsudoku/game";

export class InvalidSavedGameError extends Error {
  constructor() {
    super("The saved game has an invalid or unsupported format.");
    this.name = "InvalidSavedGameError";
  }
}

type Storage = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
};

type LegacyGameState = Pick<GameState, "difficulty" | "puzzle" | "entries" | "selectedCell">;

function isLegacyGameState(value: unknown): value is LegacyGameState {
  if (typeof value !== "object" || value === null) return false;
  const game = value as Record<string, unknown>;
  const difficulties: readonly unknown[] = ["easy", "medium", "hard", "impossible"];
  if (
    !difficulties.includes(game.difficulty) ||
    !Array.isArray(game.puzzle) ||
    !Array.isArray(game.entries) ||
    game.puzzle.length !== 81 ||
    game.entries.length !== 81
  ) {
    return false;
  }

  for (let index = 0; index < 81; index++) {
    const clue: unknown = game.puzzle[index];
    const entry: unknown = game.entries[index];
    if (
      typeof clue !== "number" ||
      !Number.isInteger(clue) ||
      clue < 0 ||
      clue > 9 ||
      (entry !== null &&
        (typeof entry !== "number" ||
          !Number.isInteger(entry) ||
          entry < 1 ||
          entry > 9)) ||
      (clue !== 0 && entry !== null)
    ) {
      return false;
    }
  }

  const selected = game.selectedCell;
  return (
    selected === null ||
    (typeof selected === "number" &&
      Number.isInteger(selected) &&
      selected >= 0 &&
      selected < 81 &&
      game.puzzle[selected] === 0)
  );
}

function isGameState(value: unknown): value is GameState {
  if (!isLegacyGameState(value)) return false;
  const game = value as LegacyGameState & Record<string, unknown>;
  if (
    !Array.isArray(game.completedPuzzleIds) ||
    !game.completedPuzzleIds.every((id: unknown) =>
      typeof id === "string" && /^[a-f0-9]{64}$/.test(id),
    ) ||
    new Set(game.completedPuzzleIds).size !== game.completedPuzzleIds.length
  ) {
    return false;
  }
  const solution = game.solution;
  if (game.puzzleId === null && solution === null) return true;
  return (
    typeof game.puzzleId === "string" &&
    /^[a-f0-9]{64}$/.test(game.puzzleId) &&
    Array.isArray(solution) &&
    isSolved(solution) &&
    game.puzzle.every((clue, index) => clue === 0 || clue === solution[index])
  );
}

export function parseSavedGame(serialized: string): GameState {
  let saved: unknown;
  try {
    saved = JSON.parse(serialized);
  } catch {
    throw new InvalidSavedGameError();
  }
  if (typeof saved !== "object" || saved === null) throw new InvalidSavedGameError();
  const record = saved as Record<string, unknown>;
  if (record.version === 1 && isLegacyGameState(record.game)) {
    return { ...record.game, puzzleId: null, solution: null, completedPuzzleIds: [] };
  }
  if (record.version !== 2 || !isGameState(record.game)) throw new InvalidSavedGameError();
  const game = record.game;
  if (game.puzzleId !== null && isGameSolved(game) && !game.completedPuzzleIds.includes(game.puzzleId)) {
    return { ...game, completedPuzzleIds: [...game.completedPuzzleIds, game.puzzleId] };
  }
  return game;
}

export function createGameStorage(storage: Storage) {
  let lastSave: Promise<void> = Promise.resolve();

  return {
    async load(): Promise<GameState | null> {
      await lastSave;
      const saved = await storage.getItem(GAME_STORAGE_KEY);
      return saved === null ? null : parseSavedGame(saved);
    },
    save(game: GameState): Promise<void> {
      const serialized = JSON.stringify({ version: 2, game });
      const save = lastSave.then(() => storage.setItem(GAME_STORAGE_KEY, serialized));
      lastSave = save.then(
        () => undefined,
        () => undefined,
      );
      return save;
    },
  };
}
