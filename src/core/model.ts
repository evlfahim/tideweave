// Board model and thread routing rules (no DOM).
import type { BoardLayout, Point } from './board.js';

export interface Thread {
  id: number;
  source: Point;
  sink: Point;
  path: Point[]; // includes source and sink, adjacent cells
}

export const key = (p: Point): string => `${p.x},${p.y}`;
export const samePoint = (a: Point, b: Point): boolean => a.x === b.x && a.y === b.y;
export const adjacent = (a: Point, b: Point): boolean =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;

export class BoardModel {
  readonly size: number;
  readonly sources: Point[];
  readonly sinks: Point[];
  readonly obstacles: Point[];
  readonly threads: Thread[];
  private obstacleSet: Set<string>;

  constructor(layout: BoardLayout) {
    this.size = layout.size;
    this.sources = layout.sources.map(p => ({ ...p }));
    this.sinks = layout.sinks.map(p => ({ ...p }));
    this.obstacles = layout.obstacles.map(p => ({ ...p }));
    this.obstacleSet = new Set(this.obstacles.map(key));
    // Initial threads: straight-ish path from source to sink (simple L-path), may be invalid; player reroutes.
    this.threads = this.sources.map((s, i) => ({
      id: i,
      source: { ...s },
      sink: { ...this.sinks[i] },
      path: [{ ...s }, { x: this.sinks[i].x, y: s.y }, { ...this.sinks[i] }],
    }));
  }

  inBounds(p: Point): boolean {
    return p.x >= 0 && p.y >= 0 && p.x < this.size && p.y < this.size;
  }
  isObstacle(p: Point): boolean { return this.obstacleSet.has(key(p)); }
  isSource(p: Point): boolean { return this.sources.some(s => samePoint(s, p)); }
  isSink(p: Point): boolean { return this.sinks.some(s => samePoint(s, p)); }

  /** Cells occupied by other threads (excluding threadId). */
  occupiedByOthers(threadId: number): Set<string> {
    const set = new Set<string>();
    for (const t of this.threads) {
      if (t.id === threadId) continue;
      for (const p of t.path) set.add(key(p));
    }
    return set;
  }

  /** Validate a candidate path for a thread. Returns list of errors (empty = valid). */
  validatePath(threadId: number, path: Point[]): string[] {
    const errors: string[] = [];
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) return ['unknown thread'];
    if (!path || path.length < 2) return ['path too short'];
    if (!samePoint(path[0], thread.source)) errors.push('path must start at source');
    if (!samePoint(path[path.length - 1], thread.sink)) errors.push('path must end at sink');

    const seen = new Set<string>();
    const others = this.occupiedByOthers(threadId);
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      if (!this.inBounds(p)) { errors.push(`cell out of bounds at index ${i}`); continue; }
      if (this.isObstacle(p)) errors.push(`cell blocked by obstacle at index ${i}`);
      const k = key(p);
      if (seen.has(k)) errors.push(`self-intersection at index ${i}`);
      seen.add(k);
      if (i > 0 && !adjacent(path[i - 1], p)) errors.push(`non-adjacent step at index ${i}`);
      // sources/sinks are endpoints; other cells must not be sources/sinks of other threads
      if (i > 0 && i < path.length - 1) {
        if (this.isSource(p) || this.isSink(p)) errors.push(`cell is a source/sink at index ${i}`);
      }
      if (others.has(k)) errors.push(`cell occupied by another thread at index ${i}`);
    }
    return errors;
  }

  isValidPath(threadId: number, path: Point[]): boolean {
    return this.validatePath(threadId, path).length === 0;
  }

  /** Set a thread's path; throws if invalid. Returns the thread. */
  setPath(threadId: number, path: Point[]): Thread {
    const errors = this.validatePath(threadId, path);
    if (errors.length) throw new Error(`Invalid path: ${errors.join('; ')}`);
    const t = this.threads.find(t => t.id === threadId)!;
    t.path = path.map(p => ({ ...p }));
    return t;
  }

  /** BFS shortest path from source to sink avoiding obstacles and other threads. */
  findPath(threadId: number): Point[] | null {
    const thread = this.threads.find(t => t.id === threadId);
    if (!thread) return null;
    const others = this.occupiedByOthers(threadId);
    const start = thread.source, goal = thread.sink;
    const dist = new Map<string, number>();
    const prev = new Map<string, string>();
    const queue: Point[] = [start];
    dist.set(key(start), 0);
    const dirs = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
    while (queue.length) {
      const cur = queue.shift()!;
      if (samePoint(cur, goal)) break;
      for (const d of dirs) {
        const next = { x: cur.x + d.x, y: cur.y + d.y };
        if (!this.inBounds(next)) continue;
        if (this.isObstacle(next)) continue;
        const k = key(next);
        if (dist.has(k)) continue;
        if (others.has(k) && !samePoint(next, goal)) continue;
        dist.set(k, (dist.get(key(cur)) ?? 0) + 1);
        prev.set(k, key(cur));
        queue.push(next);
      }
    }
    const gk = key(goal);
    if (!dist.has(gk)) return null;
    const path: Point[] = [];
    let cur = gk;
    while (cur) {
      const [x, y] = cur.split(',').map(Number);
      path.unshift({ x, y });
      if (cur === key(start)) break;
      cur = prev.get(cur) ?? '';
      if (!cur) return null;
    }
    return path;
  }

  /** True when every thread has a valid path. */
  isSolved(): boolean {
    return this.threads.every(t => this.isValidPath(t.id, t.path));
  }
}
