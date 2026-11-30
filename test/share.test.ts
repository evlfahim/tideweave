import { describe, it, expect } from 'vitest';
import { encodeShare, decodeShare, Game, dateToSeed, customSeedToSeed } from '../src/core';

describe('share encode/decode', () => {
  it('round-trips a state', () => {
    const state = {
      mode: 'freeplay' as const,
      seedLabel: 'my-seed',
      difficulty: 'hard' as const,
      actions: [
        { type: 'start' as const },
        { type: 'step' as const },
        { type: 'path' as const, threadId: 0, path: [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }] },
        { type: 'auto' as const },
      ],
    };
    const hash = encodeShare(state);
    const back = decodeShare('#' + hash);
    expect(back).toEqual(state);
  });

  it('rejects invalid hashes', () => {
    expect(decodeShare('')).toBeNull();
    expect(decodeShare('#mode=bogus&seed=x&diff=normal')).toBeNull();
    expect(decodeShare('#mode=daily&seed=x&diff=bogus')).toBeNull();
    expect(decodeShare('#mode=daily&seed=x&diff=normal&a=zzz')).toBeNull();
  });

  it('replays a game deterministically', () => {
    const seed = dateToSeed('2026-11-30');
    const g1 = new Game(seed, { size: 9, difficulty: 'normal' });
    g1.start();
    g1.step();
    const path = g1.model.findPath(0);
    if (path) g1.setPath(0, path);
    g1.step();

    const actions = [
      { type: 'start' as const },
      { type: 'step' as const },
      ...(path ? [{ type: 'path' as const, threadId: 0, path }] : []),
      { type: 'step' as const },
    ];
    const hash = encodeShare({ mode: 'daily', seedLabel: '2026-11-30', difficulty: 'normal', actions });
    const decoded = decodeShare('#' + hash)!;
    expect(decoded.mode).toBe('daily');

    const g2 = new Game(dateToSeed(decoded.seedLabel), { size: 9, difficulty: decoded.difficulty });
    for (const a of decoded.actions) {
      if (a.type === 'start') g2.start();
      else if (a.type === 'step') g2.step();
      else if (a.type === 'auto') { for (const t of g2.model.threads) g2.autoSolve(t.id); }
      else g2.setPath(a.threadId, a.path);
    }
    expect(g2.tick).toBe(g1.tick);
    expect(g2.phase).toBe(g1.phase);
    expect(g2.model.threads.map(t => t.path)).toEqual(g1.model.threads.map(t => t.path));
  });

  it('custom seed replay matches', () => {
    const seed = customSeedToSeed('abc');
    const g = new Game(seed, { size: 9, difficulty: 'easy' });
    g.start();
    g.step();
    const hash = encodeShare({ mode: 'freeplay', seedLabel: 'abc', difficulty: 'easy', actions: [{ type: 'start' }, { type: 'step' }] });
    const d = decodeShare(hash)!;
    const g2 = new Game(customSeedToSeed(d.seedLabel), { size: 9, difficulty: d.difficulty });
    for (const a of d.actions) {
      if (a.type === 'start') g2.start();
      else if (a.type === 'step') g2.step();
    }
    expect(g2.tick).toBe(g.tick);
  });
});
