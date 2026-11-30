import { describe, it, expect } from 'vitest';
import { loadStreak, recordWin, checkStreak, computeScore, STREAK_KEY } from '../src/web/score';

function memStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, _m: m };
}

describe('score/streak', () => {
  it('starts at zero', () => {
    const s = memStorage();
    expect(loadStreak(s).current).toBe(0);
  });
  it('increments on consecutive days', () => {
    const s = memStorage();
    recordWin(s, '2026-11-29', 100);
    recordWin(s, '2026-11-30', 100);
    expect(loadStreak(s).current).toBe(2);
  });
  it('resets after a gap', () => {
    const s = memStorage();
    recordWin(s, '2026-11-28', 100);
    recordWin(s, '2026-11-30', 100);
    expect(loadStreak(s).current).toBe(1);
  });
  it('does not double-count same day', () => {
    const s = memStorage();
    recordWin(s, '2026-11-30', 100);
    recordWin(s, '2026-11-30', 200);
    expect(loadStreak(s).current).toBe(1);
    expect(loadStreak(s).totalWins).toBe(1);
  });
  it('checkStreak resets stale streak', () => {
    const s = memStorage();
    recordWin(s, '2026-11-25', 100);
    const r = checkStreak(s, '2026-11-30');
    expect(r.current).toBe(0);
  });
  it('checkStreak keeps recent streak', () => {
    const s = memStorage();
    recordWin(s, '2026-11-29', 100);
    const r = checkStreak(s, '2026-11-30');
    expect(r.current).toBe(1);
  });
  it('computeScore rewards speed and streak', () => {
    expect(computeScore(10, 5000, 3)).toBeGreaterThan(computeScore(50, 30000, 0));
  });
});
