const assert = require('node:assert/strict');
const test = require('node:test');

const { isSolved } = require('../src/utils/sudoku.ts');

const solved = Array.from({ length: 81 }, (_, index) => {
  const row = Math.floor(index / 9);
  return ((row * 3 + Math.floor(row / 3) + index % 9) % 9) + 1;
});

test('accepts a completed valid board', () => {
  assert.equal(isSolved(solved), true);
});

test('rejects incomplete or out-of-range values', () => {
  assert.equal(isSolved([...solved.slice(0, 80), null]), false);
  assert.equal(isSolved([...solved.slice(0, 80), 10]), false);
  assert.equal(isSolved([...solved.slice(0, 80), 1.5]), false);
  assert.equal(isSolved(solved.slice(0, 80)), false);
  const sparse = [...solved];
  delete sparse[0];
  assert.equal(isSolved(sparse), false);
});

test('rejects duplicate values in a row or column', () => {
  const duplicateRow = [...solved];
  duplicateRow[0] = duplicateRow[1];
  assert.equal(isSolved(duplicateRow), false);

  const duplicateColumn = [...solved];
  duplicateColumn.splice(9, 9, ...solved.slice(0, 9));
  assert.equal(isSolved(duplicateColumn), false);
});

test('rejects a board with valid rows and columns but invalid boxes', () => {
  const invalidBoxes = Array.from(
    { length: 81 },
    (_, index) => ((Math.floor(index / 9) + index % 9) % 9) + 1
  );
  assert.equal(isSolved(invalidBoxes), false);
});
