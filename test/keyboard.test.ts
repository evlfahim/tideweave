import { describe, it, expect } from 'vitest';
import { moveCursor, cursorToCell } from '../src/web/keyboard';

describe('keyboard cursor', () => {
  it('moves and clamps', () => {
    expect(moveCursor({ x: 0, y: 0 }, 'up', 9)).toEqual({ x: 0, y: 0 });
    expect(moveCursor({ x: 0, y: 0 }, 'left', 9)).toEqual({ x: 0, y: 0 });
    expect(moveCursor({ x: 4, y: 4 }, 'right', 9)).toEqual({ x: 5, y: 4 });
    expect(moveCursor({ x: 8, y: 8 }, 'down', 9)).toEqual({ x: 8, y: 8 });
  });
  it('cursorToCell validates bounds', () => {
    expect(cursorToCell({ x: 2, y: 3 }, 9)).toEqual({ x: 2, y: 3 });
    expect(cursorToCell({ x: 9, y: 0 }, 9)).toBeNull();
    expect(cursorToCell({ x: -1, y: 0 }, 9)).toBeNull();
  });
});
