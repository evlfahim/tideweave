// Free-play mode helpers: best-time persistence keyed by seed+difficulty.
import type { StorageLike } from './daily';

export interface FreeplayRecord {
  seed: number;
  seedLabel: string;
  difficulty: string;
  bestMs: number;
  playedAt: string;
}

export function freeplayKey(seedLabel: string, difficulty: string): string {
  return `tideweave:freeplay:${difficulty}:${seedLabel.trim().toLowerCase()}`;
}

export function loadFreeplayBest(storage: StorageLike, seedLabel: string, difficulty: string): FreeplayRecord | null {
  try {
    const raw = storage.getItem(freeplayKey(seedLabel, difficulty));
    if (!raw) return null;
    const r = JSON.parse(raw) as FreeplayRecord;
    if (typeof r.bestMs !== 'number' || typeof r.seed !== 'number') return null;
    return r;
  } catch {
    return null;
  }
}

export function saveFreeplayBest(storage: StorageLike, seedLabel: string, difficulty: string, seed: number, ms: number, now = new Date()): FreeplayRecord {
  const prev = loadFreeplayBest(storage, seedLabel, difficulty);
  const best = prev && prev.bestMs <= ms ? prev : { seed, seedLabel, difficulty, bestMs: ms, playedAt: now.toISOString() };
  storage.setItem(freeplayKey(seedLabel, difficulty), JSON.stringify(best));
  return best;
}
