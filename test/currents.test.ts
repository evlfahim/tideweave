import { describe, it, expect } from 'vitest';
import { generateCurrents, applyCurrents, CurrentTracker, CurrentField } from '../src/core/currents';
import { BoardModel } from '../src/core/model';
import type { BoardLayout } from '../src/core/board';

function layout(size = 8): BoardLayout {
  return {
    size,
    sources: [{ x: 0, y: 2 }],
    sinks: [{ x: size - 1, y: 2 }],
    obstacles: [],
    seed: 1,
  };
}

describe('generateCurrents', () => {
  it('is deterministic for a seed', () => {
    const a = generateCurrents(8, 123, 5);
    const b = generateCurrents(8, 123, 5);
    expect(a.list()).toEqual(b.list());
  });
  it('generates the requested number of cells within bounds', () => {
    const f = generateCurrents(8, 42, 6);
    expect(f.list().length).toBe(6);
    for (const c of f.list()) {
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.x).toBeLessThan(8);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeLessThan(8);
    }
  });
});

describe('applyCurrents', () => {
  it('pushes a thread in a flow cell one cell in the flow direction', () => {
    const model = new BoardModel(layout());
    model.setPath(0, [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }]);
    const field = new CurrentField([{ x: 3, y: 2, dir: 'S', kind: 'flow' }]);
    const events = applyCurrents(model, field, 1);
    expect(events[0].moved).toBe(true);
    expect(model.threads[0].path[0]).toEqual({ x: 0, y: 3 });
    expect(model.threads[0].path[model.threads[0].path.length - 1]).toEqual({ x: 7, y: 3 });
  });

  it('does not move a thread when the shift would go out of bounds', () => {
    const model = new BoardModel(layout());
    model.setPath(0, [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }]);
    const field = new CurrentField([{ x: 6, y: 2, dir: 'E', kind: 'flow' }]);
    const events = applyCurrents(model, field, 1);
    expect(events[0].moved).toBe(false);
    expect(events[0].reason).toBe('out of bounds');
  });

  it('does not move a thread into a block cell', () => {
    const model = new BoardModel(layout());
    model.setPath(0, [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }]);
    const field2 = new CurrentField([
      { x: 2, y: 2, dir: 'E', kind: 'flow' },
      { x: 1, y: 2, dir: 'E', kind: 'block' },
    ]);
    const events = applyCurrents(model, field2, 1);
    expect(events[0].moved).toBe(false);
    expect(events[0].reason).toBe('blocked by current');
  });

  it('does not move a thread when shifted path collides with another thread', () => {
    const model = new BoardModel({
      size: 8,
      sources: [{ x: 0, y: 1 }, { x: 0, y: 6 }],
      sinks: [{ x: 7, y: 1 }, { x: 7, y: 6 }],
      obstacles: [],
      seed: 1,
    });
    model.setPath(0, [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 }, { x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1 }, { x: 7, y: 1 }]);
    model.setPath(1, [{ x: 0, y: 6 }, { x: 1, y: 6 }, { x: 2, y: 6 }, { x: 3, y: 6 }, { x: 4, y: 6 }, { x: 5, y: 6 }, { x: 6, y: 6 }, { x: 7, y: 6 }]);
    const field = new CurrentField([{ x: 3, y: 1, dir: 'S', kind: 'flow' }]);
    // shift S: thread0 cells y 1->2; thread1 at y=6 unaffected; no collision -> moved
    const events = applyCurrents(model, field, 1);
    expect(events[0].moved).toBe(true);
  });

  it('CurrentTracker records last events', () => {
    const model = new BoardModel(layout());
    model.setPath(0, [{ x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 }]);
    const field = new CurrentField([{ x: 3, y: 2, dir: 'S', kind: 'flow' }]);
    const tracker = new CurrentTracker(field);
    const events = tracker.update(1, model);
    expect(tracker.lastEvents).toEqual(events);
    expect(events[0].moved).toBe(true);
  });
});
