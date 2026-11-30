// Moving currents: flow-field cells that push threads or block movement per tick.
import type { BoardModel } from './model.js';
import { key } from './model.js';
import type { Point } from './board.js';
import { Rng } from './rng.js';

export type Dir = 'N' | 'S' | 'E' | 'W';
export const DIR_DELTA: Record<Dir, Point> = {
  N: { x: 0, y: -1 },
  S: { x: 0, y: 1 },
  E: { x: 1, y: 0 },
  W: { x: -1, y: 0 },
};
export const DIRS: Dir[] = ['N', 'S', 'E', 'W'];

export interface CurrentCell {
  x: number;
  y: number;
  dir: Dir;
  kind: 'flow' | 'block';
}

export interface CurrentEvent {
  tick: number;
  threadId: number;
  moved: boolean;
  dir: Dir | null;
  reason?: string;
}

export class CurrentField {
  readonly cells: Map<string, CurrentCell>;

  constructor(cells: CurrentCell[]) {
    this.cells = new Map(cells.map(c => [`${c.x},${c.y}`, c]));
  }

  at(p: Point): CurrentCell | null {
    return this.cells.get(key(p)) ?? null;
  }

  isBlocked(p: Point): boolean {
    const c = this.at(p);
    return !!c && c.kind === 'block';
  }

  /** All current cells. */
  list(): CurrentCell[] {
    return [...this.cells.values()];
  }
}

/** Deterministically generate a current field from a seed. */
export function generateCurrents(size: number, seed: number, count: number): CurrentField {
  const rng = new Rng(seed);
  const cells: CurrentCell[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (cells.length < count && guard++ < count * 50) {
    const x = Math.floor(rng.float() * size);
    const y = Math.floor(rng.float() * size);
    const k = `${x},${y}`;
    if (seen.has(k)) continue;
    seen.add(k);
    const kind = rng.float() < 0.25 ? 'block' : 'flow';
    const dir = DIRS[Math.floor(rng.float() * DIRS.length)];
    cells.push({ x, y, dir, kind });
  }
  return new CurrentField(cells);
}

/**
 * Apply currents for one tick: any thread occupying a flow cell is pushed
 * one cell in the cell's direction, if the whole shifted path is valid.
 * Threads in block cells are not pushed and cannot be pushed into block cells.
 */
export function applyCurrents(model: BoardModel, field: CurrentField, tick: number): CurrentEvent[] {
  const events: CurrentEvent[] = [];
  for (const thread of model.threads) {
    const flowCells = thread.path
      .map(p => field.at(p))
      .filter((c): c is CurrentCell => !!c && c.kind === 'flow');
    if (flowCells.length === 0) continue;
    const dir = flowCells[0].dir;
    const delta = DIR_DELTA[dir];
    const newPath = thread.path.map(p => ({ x: p.x + delta.x, y: p.y + delta.y }));

    // Validate shifted path against bounds, obstacles, block cells, other threads.
    const others = model.occupiedByOthers(thread.id);
    let reason: string | undefined;
    for (const p of newPath) {
      if (!model.inBounds(p)) { reason = 'out of bounds'; break; }
      if (model.isObstacle(p)) { reason = 'obstacle'; break; }
      if (field.isBlocked(p)) { reason = 'blocked by current'; break; }
      if (others.has(key(p))) { reason = 'occupied by another thread'; break; }
    }
    if (!reason) {
      // Self-intersection after shift is impossible for uniform shift; check adjacency anyway.
      for (let i = 1; i < newPath.length; i++) {
        const d = Math.abs(newPath[i].x - newPath[i - 1].x) + Math.abs(newPath[i].y - newPath[i - 1].y);
        if (d !== 1) { reason = 'non-adjacent'; break; }
      }
    }
    if (reason) {
      events.push({ tick, threadId: thread.id, moved: false, dir, reason });
      continue;
    }
    thread.path = newPath;
    thread.source = { ...newPath[0] };
    thread.sink = { ...newPath[newPath.length - 1] };
    events.push({ tick, threadId: thread.id, moved: true, dir });
  }
  return events;
}

/** Tracker that applies currents each tick and remembers last events. */
export class CurrentTracker {
  private field: CurrentField;
  private _lastEvents: CurrentEvent[] = [];

  get lastEvents(): CurrentEvent[] { return [...this._lastEvents]; }

  constructor(field: CurrentField) {
    this.field = field;
  }

  get currentField(): CurrentField { return this.field; }

  update(tick: number, model: BoardModel): CurrentEvent[] {
    this._lastEvents = applyCurrents(model, this.field, tick);
    return this._lastEvents;
  }

  reset(): void {
    this._lastEvents = [];
  }
}
