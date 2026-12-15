import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { DifficultyPicker } from "@/components/difficulty-picker";
import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import catalog from "@/data/puzzles.json";
import { useSudokuGame } from "@/hooks/use-sudoku-game";
import { useTheme } from "@/hooks/use-theme";
import { InvalidSavedGameError } from "@/utils/game-storage";
import { persistedGame } from "@/utils/persisted-game";
import { pickPuzzle } from "@/utils/puzzle-catalog";
import { createInitialGame, type GameState } from "@/utils/sudoku-game";

const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

function startFirstGame() {
  const puzzle = pickPuzzle(catalog, "easy", []);
  if (puzzle === null) throw new Error("The starter catalog has no Easy puzzles");
  return createInitialGame(puzzle);
}

export function SudokuBoard() {
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [loadState, setLoadState] = useState<
    | { status: "loading" }
    | { status: "ready"; game: GameState }
    | { status: "error"; invalid: boolean }
  >({ status: "loading" });

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const game = await persistedGame.load() ?? startFirstGame();
        if (active) setLoadState({ status: "ready", game });
      } catch (error: unknown) {
        console.error("Could not load the saved game:", error);
        if (active) setLoadState({ status: "error", invalid: error instanceof InvalidSavedGameError });
      }
    })();
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  if (loadState.status === "loading") {
    return <ThemedText accessibilityLiveRegion="polite">Loading saved game...</ThemedText>;
  }

  if (loadState.status === "error") {
    return (
      <View style={styles.storageMessage}>
        <ThemedText accessibilityRole="alert">
          {loadState.invalid
            ? "The saved game is invalid or from an unsupported version."
            : "Could not load the saved game. Please try again."}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setLoadState({ status: "loading" });
            setLoadAttempt((attempt) => attempt + 1);
          }}
          style={styles.storageButton}
        >
          <ThemedText type="linkPrimary">Retry loading</ThemedText>
        </Pressable>
        {loadState.invalid && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setLoadState({ status: "ready", game: startFirstGame() })}
            style={styles.storageButton}
          >
            <ThemedText type="linkPrimary">Discard saved game and start fresh</ThemedText>
          </Pressable>
        )}
      </View>
    );
  }

  return <LoadedSudokuBoard initialGame={loadState.game} />;
}

function LoadedSudokuBoard({ initialGame }: { initialGame: GameState }) {
  const theme = useTheme();
  const [choosingDifficulty, setChoosingDifficulty] = useState(false);
  const {
    puzzle,
    board,
    selectedCell,
    solved,
    selectCell,
    enterNumber,
    reset,
    newGame,
    saveError,
    retrySave,
    availability,
    newGameError,
  } = useSudokuGame(initialGame);

  return (
    <View style={styles.container}>
      <View
        accessibilityLabel="Sudoku board"
        style={[styles.board, { borderColor: theme.text }]}
      >
        {NUMBERS.map((row) => (
          <View key={row} style={styles.row}>
            {NUMBERS.map((column) => {
              const index = (row - 1) * 9 + column - 1;
              const isClue = puzzle[index] !== 0;
              const value = board[index];
              const selected = selectedCell === index;

              return (
                <Pressable
                  key={column}
                  accessibilityRole="button"
                  accessibilityLabel={`Row ${row}, column ${column}, ${value ?? "empty"}${isClue ? ", given" : ""}`}
                  accessibilityState={{ disabled: isClue, selected }}
                  disabled={isClue}
                  onPress={() => selectCell(index)}
                  style={({ pressed }) => [
                    styles.cell,
                    isClue && styles.clueCell,
                    !isClue && (selected || pressed) && styles.selectedCell,
                    {
                      borderRightWidth:
                        column === 9 ? 0 : column % 3 === 0 ? 4 : 2,
                      borderBottomWidth: row === 9 ? 0 : row % 3 === 0 ? 4 : 2,
                    },
                  ]}
                >
                  <ThemedText
                    style={[styles.cellText, isClue && styles.clueText]}
                  >
                    {value}
                  </ThemedText>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {solved ? (
        <View style={styles.success}>
          <ThemedText
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
          >
            Congratulations! You solved the puzzle!
          </ThemedText>
        </View>
      ) : (
        <View style={styles.numberPad}>
          {NUMBERS.map((number) => (
            <Pressable
              key={number}
              accessibilityRole="button"
              accessibilityLabel={`Enter ${number}`}
              disabled={selectedCell === null}
              accessibilityState={{ disabled: selectedCell === null }}
              onPress={() => enterNumber(number)}
              style={({ pressed }) => [
                styles.button,
                {
                  backgroundColor: pressed
                    ? theme.backgroundSelected
                    : theme.backgroundElement,
                  opacity: selectedCell === null ? 0.5 : 1,
                },
              ]}
            >
              <ThemedText style={styles.numberText}>{number}</ThemedText>
            </Pressable>
          ))}
        </View>
      )}

      <View style={styles.actions}>
        {[
          { label: "New Game", onPress: () => setChoosingDifficulty(true) },
          { label: "Reset", onPress: reset },
        ].map(({ label, onPress }) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            onPress={onPress}
            style={({ pressed }) => [
              styles.button,
              {
                backgroundColor: pressed
                  ? theme.backgroundSelected
                  : theme.backgroundElement,
              },
            ]}
          >
            <ThemedText>{label}</ThemedText>
          </Pressable>
        ))}
      </View>
      <DifficultyPicker
        visible={choosingDifficulty}
        availability={availability}
        onCancel={() => setChoosingDifficulty(false)}
        onSelect={(difficulty) => {
          if (newGame(difficulty)) setChoosingDifficulty(false);
        }}
      />
      {newGameError && <ThemedText accessibilityRole="alert">{newGameError}</ThemedText>}
      {saveError && (
        <View style={styles.storageMessage}>
          <ThemedText accessibilityRole="alert">
            Could not save your game. Your progress may be lost if you close the app.
          </ThemedText>
          <Pressable accessibilityRole="button" onPress={retrySave} style={styles.storageButton}>
            <ThemedText type="linkPrimary">Retry saving</ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: 480,
    gap: Spacing.four,
  },
  board: {
    width: "100%",
    aspectRatio: 1,
    borderWidth: 2,
  },
  row: {
    flex: 1,
    flexDirection: "row",
  },
  cell: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    borderColor: "#000000",
    backgroundColor: "#ffffff",
  },
  clueCell: {
    backgroundColor: "#515151",
  },
  selectedCell: {
    backgroundColor: "#d3d3d3",
  },
  cellText: {
    color: "#000000",
    fontSize: 22,
    lineHeight: 28,
  },
  clueText: {
    color: "#ffffff",
  },
  numberPad: {
    flexDirection: "row",
    gap: Spacing.one,
  },
  success: {
    minHeight: 52,
    justifyContent: "center",
    alignItems: "center",
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.two,
  },
  button: {
    flex: 1,
    minHeight: 52,
    borderRadius: Spacing.two,
    justifyContent: "center",
    alignItems: "center",
  },
  numberText: {
    fontSize: 22,
    lineHeight: 28,
  },
  storageMessage: {
    gap: Spacing.two,
    alignItems: "center",
  },
  storageButton: {
    minHeight: 44,
    justifyContent: "center",
    alignItems: "center",
  },
});
