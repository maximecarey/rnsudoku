import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { Spacing } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";
import type { Difficulty } from "@/utils/sudoku-game";

const DIFFICULTIES: { label: string; value: Difficulty }[] = [
  { label: "Easy", value: "easy" },
  { label: "Medium", value: "medium" },
  { label: "Hard", value: "hard" },
  { label: "Impossible", value: "impossible" },
];

type DifficultyPickerProps = {
  visible: boolean;
  onSelect: (difficulty: Difficulty) => void;
  onCancel: () => void;
  availability: Record<Difficulty, { total: number; remaining: number }>;
};

export function DifficultyPicker({ visible, onSelect, onCancel, availability }: DifficultyPickerProps) {
  const theme = useTheme();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <SafeAreaView style={styles.overlay}>
        <ScrollView contentContainerStyle={styles.content}>
          <View
            accessibilityViewIsModal
            onAccessibilityEscape={onCancel}
            style={[styles.dialog, { backgroundColor: theme.background }]}
          >
            <ThemedText type="smallBold" accessibilityRole="header">
              Choose difficulty
            </ThemedText>
            {DIFFICULTIES.map(({ label, value }) => (
              <Pressable
                key={value}
                accessibilityRole="button"
                accessibilityState={{ disabled: availability[value].remaining === 0 }}
                disabled={availability[value].remaining === 0}
                onPress={() => onSelect(value)}
                style={({ pressed }) => [
                  styles.button,
                  {
                    backgroundColor: pressed
                      ? theme.backgroundSelected
                      : theme.backgroundElement,
                    opacity: availability[value].remaining === 0 ? 0.5 : 1,
                  },
                ]}
              >
                <ThemedText>
                  {label}{availability[value].total === 0
                    ? " (coming soon)"
                    : availability[value].remaining === 0 ? " (all completed)" : ""}
                </ThemedText>
              </Pressable>
            ))}
            <Pressable
              accessibilityRole="button"
              onPress={onCancel}
              style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            >
              <ThemedText themeColor="textSecondary">Cancel</ThemedText>
            </Pressable>
          </View>
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: Spacing.three,
  },
  dialog: {
    width: "100%",
    maxWidth: 360,
    padding: Spacing.four,
    borderRadius: Spacing.three,
    gap: Spacing.two,
  },
  button: {
    minHeight: 52,
    padding: Spacing.two,
    borderRadius: Spacing.two,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: {
    opacity: 0.6,
  },
});
