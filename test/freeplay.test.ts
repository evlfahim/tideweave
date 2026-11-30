import { describe, it, expect } from 'vitest';
import { freeplayKey, loadFreeplayBest, saveFreeplayBest } from '../src/web/freeplay';

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, _m: m };
}

describe('freeplay persistence', () => {
  it('key is stable and case-insensitive on seed label', () => {
    expect(freeplayKey('abc', 'easy')).toBe(freeplayKey('ABC', 'easy'));
    expect(freeplayKey('abc', 'easy')).not.toBe(freeplayKey('abc', 'hard'));
  });
  it('saves and loads best, keeping the lower time', () => {
    const s = memStorage();
    saveFreeplayBest(s, 'abc', 'normal', 123, 5000);
    saveFreeplayBest(s, 'abc', 'normal', 123, 8000);
    expect(loadFreeplayBest(s, 'abc', 'normal')?.bestMs).toBe(5000);
    saveFreeplayBest(s, 'abc', 'normal', 123, 3000);
    expect(loadFreeplayBest(s, 'abc', 'normal')?.bestMs).toBe(3000);
  });
  it('returns null for missing/corrupt entries', () => {
    const s = memStorage();
    expect(loadFreeplayBest(s, 'nope', 'easy')).toBeNull();
    s.setItem(freeplayKey('bad', 'easy'), 'not json');
    expect(loadFreeplayBest(s, 'bad', 'easy')).toBeNull();
  });
});

import { Game, customSeedToSeed } from '../src/core';

describe('free-play determinism', () => {
  it('same custom seed + difficulty reproduces identical board', () => {
    const s = customSeedToSeed('my-seed');
    const a = new Game(s, { size: 9, difficulty: 'hard' });
    const b = new Game(s, { size: 9, difficulty: 'hard' });
    expect(a.model.size).toBe(b.model.size);
    expect(JSON.stringify(a.model.threads)).toBe(JSON.stringify(b.model.threads));
    expect(JSON.stringify(a.model.obstacles)).toBe(JSON.stringify(b.model.obstacles));
  });
  it('different seeds produce different boards', () => {
    const a = new Game(customSeedToSeed('seed-a'), { size: 9, difficulty: 'normal' });
    const b = new Game(customSeedToSeed('seed-b'), { size: 9, difficulty: 'normal' });
    expect(JSON.stringify(a.model.obstacles)).not.toBe(JSON.stringify(b.model.obstacles));
  });
});
