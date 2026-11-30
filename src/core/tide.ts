// Rising tide mechanic: water level climbs per tick, flooding cells.
import type { BoardModel } from './model.js';
import type { Point } from './board.js';

export interface TideConfig {
  startTick: number;   // first tick water begins rising
  interval: number;    // ticks between rises
  rate: number;        // cells of water added per rise
  maxLevel: number;    // cap on flooded rows
}

export const DEFAULT_TIDE: TideConfig = { startTick: 10, interval: 8, rate: 1, maxLevel: 6 };

/** Water level (number of flooded rows from the bottom) at a given tick. */
export function tideLevelAt(tick: number, config: TideConfig = DEFAULT_TIDE): number {
  if (tick < config.startTick) return 0;
  const rises = Math.floor((tick - config.startTick) / config.interval) + 1;
  return Math.min(config.maxLevel, rises * config.rate);
}

/** Cells flooded at a given level (bottom rows). */
export function floodedCells(size: number, level: number): Point[] {
  const cells: Point[] = [];
  for (let y = size - level; y < size; y++) {
    if (y < 0) continue;
    for (let x = 0; x < size; x++) cells.push({ x, y });
  }
  return cells;
}

/** Thread ids whose path passes through a flooded cell. */
export function floodedThreads(model: BoardModel, level: number): number[] {
  if (level <= 0) return [];
  const flooded = new Set(floodedCells(model.size, level).map(p => `${p.x},${p.y}`));
  const out: number[] = [];
  for (const t of model.threads) {
    if (t.path.some(p => flooded.has(`${p.x},${p.y}`))) out.push(t.id);
  }
  return out;
}

/** A reroute event emitted when a thread becomes flooded. */
export interface RerouteEvent {
  tick: number;
  threadId: number;
  floodedCells: Point[];
}

/**
 * Tracks tide state across ticks; returns events for newly flooded threads.
 */
export class TideTracker {
  private config: TideConfig;
  private flooded = new Set<number>();

  constructor(config: TideConfig = DEFAULT_TIDE) {
    this.config = config;
  }

  level(tick: number): number {
    return tideLevelAt(tick, this.config);
  }

  /** Advance to tick; returns events for threads newly flooded at this tick. */
  update(tick: number, model: BoardModel): RerouteEvent[] {
    const level = this.level(tick);
    const events: RerouteEvent[] = [];
    const flooded = new Set(floodedCells(model.size, level).map(p => `${p.x},${p.y}`));
    for (const t of model.threads) {
      if (this.flooded.has(t.id)) continue;
      const hits = t.path.filter(p => flooded.has(`${p.x},${p.y}`));
      if (hits.length > 0) {
        this.flooded.add(t.id);
        events.push({ tick, threadId: t.id, floodedCells: hits });
      }
    }
    return events;
  }

  reset(): void { this.flooded.clear(); }
}
