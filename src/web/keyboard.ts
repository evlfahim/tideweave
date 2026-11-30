// Pure keyboard-cursor helpers (DOM-free, testable).
export interface Cursor { x: number; y: number }

export type Dir = 'up' | 'down' | 'left' | 'right';

export function moveCursor(c: Cursor, dir: Dir, size: number): Cursor {
  const next = { ...c };
  if (dir === 'up') next.y -= 1;
  else if (dir === 'down') next.y += 1;
  else if (dir === 'left') next.x -= 1;
  else if (dir === 'right') next.x += 1;
  next.x = Math.max(0, Math.min(size - 1, next.x));
  next.y = Math.max(0, Math.min(size - 1, next.y));
  return next;
}

export function cursorToCell(c: Cursor, size: number): Cursor | null {
  if (c.x < 0 || c.y < 0 || c.x >= size || c.y >= size) return null;
  return { x: c.x, y: c.y };
}
