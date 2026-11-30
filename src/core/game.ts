// Game loop and state machine (no DOM).
import type { BoardLayout, Point } from './board.js';
import { generateBoardLayout } from './board.js';
import { BoardModel, key, samePoint } from './model.js';
import { TideTracker, type TideConfig, DEFAULT_TIDE } from './tide.js';
import { CurrentTracker, generateCurrents, type CurrentField } from './currents.js';

export type GamePhase = 'menu' | 'playing' | 'won' | 'lost';

export interface GameConfig {
  size?: number;
  difficulty?: 'easy' | 'normal' | 'hard';
  tide?: TideConfig;
  currents?: boolean;
  currentCount?: number;
}

export interface GameState {
  phase: GamePhase;
  tick: number;
  seed: number;
  tideLevel: number;
  solved: boolean;
  lost: boolean;
  events: unknown[];
}

export class Game {
  readonly seed: number;
  private readonly layout: BoardLayout;
  readonly model: BoardModel;
  readonly tide: TideTracker;
  readonly currents: CurrentTracker | null;
  phase: GamePhase = 'menu';
  tickCount = 0;
  private lastEvents: unknown[] = [];

  constructor(seed: number, config: GameConfig = {}) {
    this.seed = seed;
    const layout: BoardLayout = generateBoardLayout(seed, {
      size: config.size,
      difficulty: config.difficulty,
    });
    this.layout = layout;
    this.model = new BoardModel(layout);
    this.tide = new TideTracker(config.tide ?? DEFAULT_TIDE);
    this.currents = config.currents === false
      ? null
      : new CurrentTracker(generateCurrents(layout.size, seed ^ 0x9e3779b9, config.currentCount ?? 6));
  }

  start(): void {
    if (this.phase === 'menu') this.phase = 'playing';
  }

  reset(): void {
    this.phase = 'menu';
    this.tickCount = 0;
    this.tide.reset();
    this.currents?.reset();
    this.lastEvents = [];
    const fresh = new BoardModel(this.layout);
    this.model.threads.length = 0;
    this.model.threads.push(...fresh.threads);
  }

  /** Advance one tick: tide, currents, win/loss check. */
  step(): unknown[] {
    if (this.phase !== 'playing') return [];
    this.tickCount++;
    const events: unknown[] = [];
    const tideEvents = this.tide.update(this.tickCount, this.model);
    events.push(...tideEvents);
    if (this.currents) {
      const curEvents = this.currents.update(this.tickCount, this.model);
      events.push(...curEvents);
    }
    this.lastEvents = events;
    this.checkEnd();
    return events;
  }

  /** Alias for step() — advance one tick. */
  tick(): unknown[] {
    return this.step();
  }

  /** Alias for setPath() — reroute a thread. */
  moveThread(threadId: number, path: Point[]): void {
    this.setPath(threadId, path);
  }

  /** Set a thread's path (player reroute). Throws if invalid. */
  setPath(threadId: number, path: Point[]): void {
    if (this.phase !== 'playing') throw new Error('Game not playing');
    this.model.setPath(threadId, path);
    this.checkEnd();
  }

  /** Auto-solve a thread using BFS. Returns true if a path was found. */
  autoSolve(threadId: number): boolean {
    if (this.phase !== 'playing') return false;
    const path = this.model.findPath(threadId);
    if (!path) return false;
    this.model.setPath(threadId, path);
    this.checkEnd();
    return true;
  }

  checkEnd(): void {
    if (this.phase !== 'playing') return;
    if (this.model.isSolved()) {
      this.phase = 'won';
      return;
    }
    // Lost when tide floods all remaining rows (level >= size) or a thread is fully flooded
    const level = this.tide.level(this.tickCount);
    if (level >= this.model.size) {
      this.phase = 'lost';
      return;
    }
    const flooded = new Set<string>();
    for (let y = this.model.size - level; y < this.model.size; y++) {
      for (let x = 0; x < this.model.size; x++) flooded.add(`${x},${y}`);
    }
    for (const t of this.model.threads) {
      if (t.path.every(p => flooded.has(key(p)))) {
        this.phase = 'lost';
        return;
      }
    }
  }

  get state(): GameState {
    return {
      phase: this.phase,
      tick: this.tickCount,
      seed: this.seed,
      tideLevel: this.tide.level(this.tickCount),
      solved: this.model.isSolved(),
      lost: this.phase === 'lost',
      events: [...this.lastEvents],
    };
  }
}

/** Facade matching the plugin API: createGame(seed, config?). */
export function createGame(seed: number, config: GameConfig = {}): Game {
  return new Game(seed, config);
}
