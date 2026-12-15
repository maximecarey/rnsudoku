import { useEffect, useMemo, useReducer, useRef, useState } from "react";

import catalog from "@/data/puzzles.json";
import { persistedGame } from "@/utils/persisted-game";
import { pickPuzzle } from "@/utils/puzzle-catalog";
import { gameReducer, isGameSolved, type Difficulty, type GameState } from "@/utils/sudoku-game";

export function useSudokuGame(initialGame: GameState) {
  const [state, dispatch] = useReducer(gameReducer, initialGame);
  const [saveError, setSaveError] = useState(false);
  const [newGameError, setNewGameError] = useState<string | null>(null);
  const [saveAttempt, setSaveAttempt] = useState(0);
  const mounted = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    void persistedGame.save(state).then(
      () => {
        if (mounted.current) setSaveError(false);
      },
      (error: unknown) => {
        console.error("Could not save the game:", error);
        if (mounted.current) setSaveError(true);
      },
    );
  }, [state, saveAttempt]);

  const { puzzle, entries, solution } = state;
  const { board, solved } = useMemo(() => {
    const board = puzzle.map((clue, index) => clue || entries[index]);
    return { board, solved: isGameSolved({ puzzle, entries, solution }) };
  }, [puzzle, entries, solution]);

  const availability = useMemo(() => {
    const completed = new Set(state.completedPuzzleIds);
    const count = (difficulty: Difficulty) => {
      const ids = Object.keys(catalog[difficulty]);
      return { total: ids.length, remaining: ids.filter((id) => !completed.has(id)).length };
    };
    return { easy: count("easy"), medium: count("medium"), hard: count("hard"), impossible: count("impossible") };
  }, [state.completedPuzzleIds]);

  return {
    ...state,
    board,
    solved,
    saveError,
    newGameError,
    availability,
    retrySave: () => setSaveAttempt((attempt) => attempt + 1),
    selectCell: (index: number) => dispatch({ type: "select-cell", index }),
    enterNumber: (value: number) => dispatch({ type: "enter-number", value }),
    reset: () => dispatch({ type: "reset" }),
    newGame: (difficulty: Difficulty) => {
      const puzzle = pickPuzzle(catalog, difficulty, state.completedPuzzleIds, state.puzzleId);
      if (puzzle === null) {
        setNewGameError(availability[difficulty].total === 0
          ? "No puzzles are available for this difficulty yet."
          : "You have completed every puzzle in this difficulty.");
        return false;
      }
      setNewGameError(null);
      dispatch({ type: "new-game", puzzle });
      return true;
    },
  };
}
