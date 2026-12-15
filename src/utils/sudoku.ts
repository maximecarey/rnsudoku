export function isSolved(board: readonly (number | null)[]): boolean {
  if (
    board.length !== 81 ||
    Array.from(board).some(
      (value) => value === null || !Number.isInteger(value) || value < 1 || value > 9
    )
  ) {
    return false;
  }

  for (let group = 0; group < 9; group++) {
    const row = new Set<number | null>();
    const column = new Set<number | null>();
    const box = new Set<number | null>();

    for (let offset = 0; offset < 9; offset++) {
      row.add(board[group * 9 + offset]);
      column.add(board[offset * 9 + group]);
      const boxRow = Math.floor(group / 3) * 3 + Math.floor(offset / 3);
      const boxColumn = (group % 3) * 3 + (offset % 3);
      box.add(board[boxRow * 9 + boxColumn]);
    }

    if (row.size !== 9 || column.size !== 9 || box.size !== 9) {
      return false;
    }
  }

  return true;
}
