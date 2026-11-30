import { describe, it, expect } from 'vitest';
import { hashString, hashString64, mulberry32, Rng, dateToSeed, customSeedToSeed, normalizeDate, generateBoardLayout } from '../src/core';

describe('rng', () => {
  it('hashString is stable', () => {
    expect(hashString('tideweave')).toBe(hashString('tideweave'));
    expect(hashString('a')).not.toBe(hashString('b'));
  });
  it('mulberry32 is deterministic', () => {
    const a = mulberry32(42); const b = mulberry32(42);
    for (let i = 0; i < 100; i++) expect(a()).toBe(b());
  });
  it('Rng.int stays in range', () => {
    const r = new Rng(7);
    for (let i = 0; i < 500; i++) {
      const v = r.int(3, 9);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(9);
    }
  });
});

describe('daily seed', () => {
  it('normalizeDate validates format', () => {
    expect(normalizeDate('2026-11-30')).toBe('2026-11-30');
    expect(() => normalizeDate('30-11-2026')).toThrow();
    expect(() => normalizeDate('2026-13-01')).toThrow();
  });
  it('dateToSeed is stable and differs by date', () => {
    expect(dateToSeed('2026-11-30')).toBe(dateToSeed('2026-11-30'));
    expect(dateToSeed('2026-11-30')).not.toBe(dateToSeed('2026-11-29'));
  });
  it('customSeedToSeed is stable and differs by seed', () => {
    expect(customSeedToSeed('abc')).toBe(customSeedToSeed('abc'));
    expect(customSeedToSeed('abc')).not.toBe(customSeedToSeed('abd'));
    expect(() => customSeedToSeed('  ')).toThrow();
  });
});

describe('board layout', () => {
  it('is deterministic for a seed', () => {
    const a = generateBoardLayout(123);
    const b = generateBoardLayout(123);
    expect(a).toEqual(b);
  });
  it('differs across seeds', () => {
    const a = generateBoardLayout(1);
    const b = generateBoardLayout(2);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });
  it('places sources/sinks on opposite edges and obstacles inside', () => {
    const l = generateBoardLayout(99);
    for (const s of l.sources) expect(s.x).toBe(0);
    for (const s of l.sinks) expect(s.x).toBe(l.size - 1);
    for (const o of l.obstacles) {
      expect(o.x).toBeGreaterThan(0);
      expect(o.x).toBeLessThan(l.size - 1);
    }
  });
});
