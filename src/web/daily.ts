// Daily seed mode helpers: best-time persistence (storage-agnostic).
export interface StorageLike {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
}

export interface BestRecord {
  seed: number;
  date: string;
  bestMs: number;
  playedAt: string;
}

export function dailyKey(date: string): string {
  return `tideweave:daily:${date}`;
}

export function loadBest(storage: StorageLike, date: string): BestRecord | null {
  try {
    const raw = storage.getItem(dailyKey(date));
    if (!raw) return null;
    const r = JSON.parse(raw) as BestRecord;
    if (typeof r.bestMs !== 'number' || typeof r.seed !== 'number') return null;
    return r;
  } catch {
    return null;
  }
}

export function saveBest(storage: StorageLike, date: string, seed: number, ms: number, now = new Date()): BestRecord {
  const prev = loadBest(storage, date);
  const best = prev && prev.bestMs <= ms ? prev : { seed, date, bestMs: ms, playedAt: now.toISOString() };
  storage.setItem(dailyKey(date), JSON.stringify(best));
  return best;
}

export function formatMs(ms: number): string {
  const s = Math.floor(ms / 1000);
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
