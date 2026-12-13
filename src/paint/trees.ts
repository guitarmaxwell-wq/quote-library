// The practice trees: paths of specific paintings to make, each building on the last.
// The content is in treeData.ts; this file is the shape and the rules for what's open.

export interface Step {
  /** Stable id, e.g. "value-3"; progress and paintings refer to it. */
  id: string;
  title: string;
  /** The painting to make: subject, setup, light. */
  paint: string;
  /** Limits: size, time, palette. */
  limits: string;
  /** What it trains. */
  trains: string;
  /** How to know it worked. */
  check: string;
  /** Steps to do first, on this path or others; empty means it can be started any time. */
  requires: string[];
}

export interface Path {
  id: string;
  name: string;
  /** One line on what the path is for. */
  aim: string;
  kind: 'skill' | 'subject';
  steps: Step[];
}

export type StepState = 'done' | 'next' | 'open' | 'locked';

export function stepIndex(paths: Path[]): Map<string, { path: Path; step: Step; index: number }> {
  const out = new Map<string, { path: Path; step: Step; index: number }>();
  for (const path of paths) path.steps.forEach((step, index) => out.set(step.id, { path, step, index }));
  return out;
}

/**
 * A step is open once every step it requires is done; the first open step on a path is its
 * "next" one.
 */
export function stepStates(path: Path, done: Record<string, string>): Map<string, StepState> {
  const out = new Map<string, StepState>();
  let nextGiven = false;
  for (const s of path.steps) {
    if (done[s.id]) out.set(s.id, 'done');
    else if (!s.requires.every((r) => done[r])) out.set(s.id, 'locked');
    else if (nextGiven) out.set(s.id, 'open');
    else {
      nextGiven = true;
      out.set(s.id, 'next');
    }
  }
  return out;
}

/** How far along a path is, 0…1. */
export const progress = (path: Path, done: Record<string, string>) => path.steps.filter((s) => done[s.id]).length / path.steps.length;
