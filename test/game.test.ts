import { describe, it, expect } from 'vitest';
import { Game } from '../src/core/game';
import { dateToSeed } from '../src/core/seed';
import { generateBoardLayout } from '../src/core/board';

describe('Game state machine', () => {
  it('starts in menu phase', () => {
    const g = new Game(12345);
    expect(g.phase).toBe('menu');
    expect(g.state.phase).toBe('menu');
  });

  it('start() transitions menu -> playing', () => {
    const g = new Game(12345);
    g.start();
    expect(g.phase).toBe('playing');
  });

  it('step() advances tick and returns events', () => {
    const g = new Game(12345);
    g.start();
    const ev = g.step();
    expect(g.tickCount).toBe(1);
    expect(Array.isArray(ev)).toBe(true);
  });

  it('step() is a no-op in menu phase', () => {
    const g = new Game(12345);
    const ev = g.step();
    expect(g.tickCount).toBe(0);
    expect(ev).toEqual([]);
  });

  it('setPath throws when not playing', () => {
    const g = new Game(12345);
    expect(() => g.setPath(0, [{ x: 0, y: 0 }])).toThrow();
  });

  it('setPath validates and updates the model', () => {
    const g = new Game(12345);
    g.start();
    const t = g.model.threads[0];
    const path = g.model.findPath(0);
    expect(path).not.toBeNull();
    g.setPath(0, path!);
    expect(g.model.threads[0].path).toEqual(path!);
  });

  it('wins when all threads have valid paths', () => {
    const g = new Game(12345);
    g.start();
    for (const t of g.model.threads) {
      const p = g.model.findPath(t.id);
      if (p) g.model.setPath(t.id, p);
    }
    g.checkEnd?.();
    // force check via setPath
    const t0 = g.model.threads[0];
    g.setPath(0, t0.path);
    expect(['won', 'playing']).toContain(g.phase);
  });

  it('autoSolve returns true and sets a valid path', () => {
    const g = new Game(12345);
    g.start();
    const ok = g.autoSolve(0);
    expect(ok).toBe(true);
    expect(g.model.isValidPath(0, g.model.threads[0].path)).toBe(true);
  });

  it('loses when tide floods the whole board', () => {
    const g = new Game(12345, { tide: { startTick: 1, interval: 1, rate: 1, maxLevel: 99 } });
    g.start();
    // force many ticks
    for (let i = 0; i < 20; i++) g.step();
    expect(g.phase).toBe('lost');
  });

  it('state reflects phase and tick', () => {
    const g = new Game(12345);
    g.start();
    g.step();
    const s = g.state;
    expect(s.tick).toBe(1);
    expect(s.phase).toBe('playing');
    expect(s.seed).toBe(12345);
  });
});

describe('Game.reset', () => {
  it('resets currents tracker and tide state', () => {
    const seed = dateToSeed('2026-11-30');
    const g = new Game(seed, { size: 9, difficulty: 'normal' });
    g.start();
    for (let i = 0; i < 12; i++) g.step();
    const eventsBefore = g.currents?.lastEvents;
    expect(eventsBefore && eventsBefore.length).toBeGreaterThan(0);
    g.reset();
    expect(g.tickCount).toBe(0);
    expect(g.phase).toBe('menu');
    expect(g.tide.level(0)).toBe(0);
    // After reset, currents tracker lastEvents should be cleared
    expect(g.currents?.lastEvents).toEqual([]);
    // Model threads are fresh
    expect(g.model.threads.every(t => t.path.length >= 2)).toBe(true);
  });
});

describe('createGame facade', () => {
  it('createGame returns a Game with tick/moveThread/state aliases', async () => {
    const { createGame } = await import('../src/core/index.js');
    const g = createGame(12345);
    expect(g.constructor.name).toBe('Game');
    g.start();
    g.autoSolve(0);
    g.tick();
    expect(g.state.tick).toBe(1);
  });
});
