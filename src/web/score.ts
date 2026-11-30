// Score and streak system (storage-agnostic).
import type { StorageLike } from './daily';

export interface StreakRecord {
  current: number;
  best: number;
  totalWins: number;
  lastWinDate: string | null;
  lastScore: number;
}

export const STREAK_KEY = 'tideweave:streak';

export function loadStreak(storage: StorageLike): StreakRecord {
  try {
    const raw = storage.getItem(STREAK_KEY);
    if (!raw) return { current: 0, best: 0, totalWins: 0, lastWinDate: null, lastScore: 0 };
    const r = JSON.parse(raw) as StreakRecord;
    if (typeof r.current !== 'number' || typeof r.best !== 'number') throw new Error('bad');
    return {
      current: r.current,
      best: r.best,
      totalWins: typeof r.totalWins === 'number' ? r.totalWins : 0,
      lastWinDate: typeof r.lastWinDate === 'string' ? r.lastWinDate : null,
      lastScore: typeof r.lastScore === 'number' ? r.lastScore : 0,
    };
  } catch {
    return { current: 0, best: 0, totalWins: 0, lastWinDate: null, lastScore: 0 };
  }
}

function dayBefore(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

/** Compute a score for a win. Higher is better. */
export function computeScore(ticks: number, ms: number, streak: number): number {
  const base = Math.max(0, 10000 - ticks * 50 - Math.floor(ms / 1000) * 10);
  return base + streak * 100;
}

/** Record a win for `date`. Returns updated record. */
export function recordWin(storage: StorageLike, date: string, score: number): StreakRecord {
  const prev = loadStreak(storage);
  let current: number;
  if (prev.lastWinDate === date) {
    current = prev.current; // already counted today
  } else if (prev.lastWinDate === dayBefore(date)) {
    current = prev.current + 1;
  } else {
    current = 1;
  }
  const rec: StreakRecord = {
    current,
    best: Math.max(prev.best, current),
    totalWins: prev.lastWinDate === date ? prev.totalWins : prev.totalWins + 1,
    lastWinDate: date,
    lastScore: Math.max(prev.lastScore, score),
  };
  storage.setItem(STREAK_KEY, JSON.stringify(rec));
  return rec;
}

/** Reset the current streak if the last win was more than one day ago. */
export function checkStreak(storage: StorageLike, date: string): StreakRecord {
  const prev = loadStreak(storage);
  if (prev.lastWinDate && prev.lastWinDate !== date && prev.lastWinDate !== dayBefore(date)) {
    const rec: StreakRecord = { ...prev, current: 0 };
    storage.setItem(STREAK_KEY, JSON.stringify(rec));
    return rec;
  }
  return prev;
}
