import { describe, it, expect } from 'vitest';
import { loadBest, saveBest, dailyKey, formatMs, type StorageLike } from '../src/web/daily';

function memStorage(): StorageLike & { data: Map<string,string> } {
  const data = new Map<string,string>();
  return { data, getItem: k => data.get(k) ?? null, setItem: (k,v) => { data.set(k,v); } };
}

describe('daily best time', () => {
  it('saves and loads best record', () => {
    const s = memStorage();
    const r = saveBest(s, '2026-11-30', 123, 5000, new Date('2026-11-30T12:00:00Z'));
    expect(r.bestMs).toBe(5000);
    expect(loadBest(s, '2026-11-30')?.bestMs).toBe(5000);
  });
  it('keeps the lower best', () => {
    const s = memStorage();
    saveBest(s, '2026-11-30', 1, 5000);
    saveBest(s, '2026-11-30', 1, 8000);
    expect(loadBest(s, '2026-11-30')?.bestMs).toBe(5000);
    saveBest(s, '2026-11-30', 1, 3000);
    expect(loadBest(s, '2026-11-30')?.bestMs).toBe(3000);
  });
  it('keys by date', () => {
    const s = memStorage();
    saveBest(s, '2026-11-30', 1, 1000);
    expect(loadBest(s, '2026-11-29')).toBeNull();
    expect(dailyKey('2026-11-30')).toContain('2026-11-30');
  });
  it('formats ms', () => {
    expect(formatMs(0)).toBe('0:00');
    expect(formatMs(65000)).toBe('1:05');
  });
});
