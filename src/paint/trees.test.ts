import { describe, expect, it } from 'vitest';
import { pathsForDay } from './Practice';
import { PATHS } from './treeData';
import { stepIndex, stepStates } from './trees';

describe('practice trees', () => {
  it('has every path, with unique ids and prerequisites that exist and come first', () => {
    expect(PATHS.map((p) => p.id)).toEqual(['value', 'colour', 'edges', 'drawing', 'composition', 'stilllife', 'landscape', 'people']);
    const index = stepIndex(PATHS);
    expect(index.size).toBe(PATHS.reduce((n, p) => n + p.steps.length, 0));
    // No cycles: every step can be reached by finishing steps in some order.
    const done: Record<string, string> = {};
    let progress = true;
    while (progress) {
      progress = false;
      for (const { step } of index.values())
        if (!done[step.id] && step.requires.every((r) => done[r])) {
          done[step.id] = '2026-01-01';
          progress = true;
        }
    }
    for (const { step } of index.values()) for (const r of step.requires) expect(index.has(r)).toBe(true);
    expect(Object.keys(done).length).toBe(index.size);
  });

  it('opens a step once what it requires is done, even out of path order', () => {
    const value = PATHS.find((p) => p.id === 'value')!;
    const states = stepStates(value, {});
    expect(states.get('value-1')).toBe('next');
    expect(states.get('value-2')).toBe('locked');
    const drawing = PATHS.find((p) => p.id === 'drawing')!;
    const s = stepStates(drawing, { 'drawing-1': '2026-01-01' });
    expect(s.get('drawing-1')).toBe('done');
    expect(s.get('drawing-2')).toBe('next');
    expect(s.get('drawing-4')).toBe('open');
  });

  it('rotates paths through the week and rests on Sunday', () => {
    expect(pathsForDay(new Date(2026, 11, 13))).toEqual([]); // a Sunday
    expect(pathsForDay(new Date(2026, 11, 15))).toEqual(['landscape']); // a Tuesday
  });
});
