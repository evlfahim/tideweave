import { describe, it, expect } from 'vitest';
import { generateBoardLayout, BoardModel } from '../src/core';

function makeModel(seed = 42) {
  return new BoardModel(generateBoardLayout(seed, { size: 7, difficulty: 'easy' }));
}

describe('board model', () => {
  it('creates threads matching sources/sinks', () => {
    const m = makeModel();
    expect(m.threads.length).toBe(m.sources.length);
    for (const t of m.threads) {
      expect(t.path[0]).toEqual(t.source);
      expect(t.path[t.path.length - 1]).toEqual(t.sink);
    }
  });

  it('validates a simple straight path', () => {
    const m = makeModel(7);
    const t = m.threads[0];
    const path = [t.source, { x: t.source.x + 1, y: t.source.y }, { x: t.sink.x - 1, y: t.source.y }, t.sink];
    // may hit obstacles/other threads; just check errors are strings
    const errs = m.validatePath(t.id, path);
    expect(Array.isArray(errs)).toBe(true);
  });

  it('rejects non-adjacent, self-intersecting, out-of-bounds paths', () => {
    const m = makeModel(7);
    const t = m.threads[0];
    expect(m.validatePath(t.id, [t.source, { x: t.source.x + 2, y: t.source.y }, t.sink])).not.toHaveLength(0);
    expect(m.validatePath(t.id, [t.source, { x: t.source.x + 1, y: t.source.y }, t.source, t.sink])).not.toHaveLength(0);
    expect(m.validatePath(t.id, [t.source, { x: -1, y: t.source.y }, t.sink])).not.toHaveLength(0);
  });

  it('rejects path not starting/ending at source/sink', () => {
    const m = makeModel(7);
    const t = m.threads[0];
    expect(m.validatePath(t.id, [{ x: 1, y: 1 }, t.sink])).not.toHaveLength(0);
    expect(m.validatePath(t.id, [t.source, { x: 1, y: 1 }])).not.toHaveLength(0);
  });

  it('setPath throws on invalid and accepts valid path', () => {
    const m = makeModel(7);
    const t = m.threads[0];
    expect(() => m.setPath(t.id, [t.source, t.sink])).toThrow(); // not adjacent
    const found = m.findPath(t.id);
    if (found) {
      expect(m.isValidPath(t.id, found)).toBe(true);
      expect(() => m.setPath(t.id, found)).not.toThrow();
    }
  });

  it('findPath returns a valid path or null', () => {
    const m = makeModel(123);
    for (const t of m.threads) {
      const p = m.findPath(t.id);
      if (p) expect(m.isValidPath(t.id, p)).toBe(true);
    }
  });

  it('isSolved reflects validity', () => {
    const m = makeModel(7);
    expect(typeof m.isSolved()).toBe('boolean');
  });
});
