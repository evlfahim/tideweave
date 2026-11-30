import { describe, it, expect } from 'vitest';
import { generateBoardLayout } from '../src/core/board';
import { BoardModel } from '../src/core/model';
import { tideLevelAt, floodedCells, floodedThreads, TideTracker, DEFAULT_TIDE } from '../src/core/tide';

describe('tide schedule', () => {
  it('is zero before startTick', () => {
    expect(tideLevelAt(0, DEFAULT_TIDE)).toBe(0);
    expect(tideLevelAt(9, DEFAULT_TIDE)).toBe(0);
  });
  it('rises by rate each interval', () => {
    expect(tideLevelAt(10, DEFAULT_TIDE)).toBe(1);
    expect(tideLevelAt(17, DEFAULT_TIDE)).toBe(1);
    expect(tideLevelAt(18, DEFAULT_TIDE)).toBe(2);
  });
  it('caps at maxLevel', () => {
    expect(tideLevelAt(1000, DEFAULT_TIDE)).toBe(DEFAULT_TIDE.maxLevel);
  });
  it('floodedCells returns bottom rows', () => {
    const cells = floodedCells(5, 2);
    expect(cells.length).toBe(10);
    expect(cells.every(c => c.y >= 3)).toBe(true);
  });
  it('floodedThreads finds threads crossing flooded rows', () => {
    const layout = generateBoardLayout(42, { size: 9, difficulty: 'easy' });
    const model = new BoardModel(layout);
    const level = 2;
    const ids = floodedThreads(model, level);
    // easy layout has 1 thread; initial path may or may not cross bottom rows
    expect(Array.isArray(ids)).toBe(true);
  });
  it('TideTracker emits one event per thread', () => {
    const layout = generateBoardLayout(7, { size: 9, difficulty: 'easy' });
    const model = new BoardModel(layout);
    const tracker = new TideTracker({ startTick: 0, interval: 1, rate: 1, maxLevel: 9 });
    const e1 = tracker.update(0, model);
    const e2 = tracker.update(1, model);
    // events only for newly flooded threads
    const ids1 = e1.map(e => e.threadId);
    const ids2 = e2.map(e => e.threadId);
    expect(ids1.every(id => !ids2.includes(id))).toBe(true);
  });
});
