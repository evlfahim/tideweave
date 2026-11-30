// Daily-seed generator: date string -> numeric seed.
import { hashString64 } from './rng.js';

/** Normalize a date to YYYY-MM-DD (UTC). Throws on invalid input. */
export function normalizeDate(input: string | Date): string {
  if (input instanceof Date) {
    if (isNaN(input.getTime())) throw new Error('Invalid Date');
    return input.toISOString().slice(0, 10);
  }
  const s = input.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error(`Invalid date format: ${input}`);
  const d = new Date(s + 'T00:00:00Z');
  if (isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) throw new Error(`Invalid date: ${input}`);
  return s;
}

/** Deterministic numeric seed for a date string (YYYY-MM-DD). */
export function dateToSeed(date: string | Date): number {
  const d = normalizeDate(date);
  return hashString64(`tideweave:${d}`) % 0x7fffffff;
}

/** Seed for a custom free-play seed string. */
export function customSeedToSeed(seed: string): number {
  const s = seed.trim();
  if (!s) throw new Error('Seed must not be empty');
  return hashString64(`tideweave:custom:${s}`) % 0x7fffffff;
}
