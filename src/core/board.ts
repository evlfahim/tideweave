// Deterministic board layout generation from a seed.
import { Rng } from './rng.js';

export interface Point { x: number; y: number }

export interface BoardLayout {
  size: number;             // grid is size x size
  sources: Point[];         // thread source cells (left edge)
  sinks: Point[];           // thread sink cells (right edge)
  obstacles: Point[];       // blocked cells
  seed: number;
}

export interface LayoutOptions {
  size?: number;
  difficulty?: 'easy' | 'normal' | 'hard';
}

const DIFFICULTY_OBSTACLES: Record<string, number> = { easy: 0.08, normal: 0.14, hard: 0.2 };

export function generateBoardLayout(seed: number, opts: LayoutOptions = {}): BoardLayout {
  const size = opts.size ?? 9;
  const difficulty = opts.difficulty ?? 'normal';
  const rng = new Rng(seed);
  const obstacles: Point[] = [];
  const obstacleCount = Math.round(size * size * DIFFICULTY_OBSTACLES[difficulty]);

  // Sources on left column, sinks on right column.
  const sourceCount = difficulty === 'easy' ? 1 : 2;
  const sinkCount = sourceCount;
  const sources: Point[] = [];
  const sinks: Point[] = [];
  const usedY = new Set<number>();
  while (sources.length < sourceCount) {
    const y = rng.int(1, size - 2);
    if (usedY.has(y)) continue;
    usedY.add(y);
    sources.push({ x: 0, y });
  }
  usedY.clear();
  while (sinks.length < sinkCount) {
    const y = rng.int(1, size - 2);
    if (usedY.has(y)) continue;
    usedY.add(y);
    sinks.push({ x: size - 1, y });
  }

  const reserved = new Set([...sources, ...sinks].map(p => `${p.x},${p.y}`));
  let guard = 0;
  while (obstacles.length < obstacleCount && guard++ < 1000) {
    const x = rng.int(1, size - 2);
    const y = rng.int(0, size - 1);
    const key = `${x},${y}`;
    if (reserved.has(key)) continue;
    if (obstacles.some(o => o.x === x && o.y === y)) continue;
    obstacles.push({ x, y });
  }

  return { size, sources, sinks, obstacles, seed };
}
