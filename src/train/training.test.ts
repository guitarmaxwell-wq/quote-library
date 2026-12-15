import { describe, expect, it } from 'vitest';
import { parseTime, partsTime, timeParts } from './Workout';
import {
  DEFAULT_SETTINGS,
  finishWorkout,
  logWorkout,
  moveToDay,
  personalBests,
  typesUsed,
  workoutTitle,
  prefill,
  records,
  setScore,
  startWorkout,
  stationsUsed,
  streak,
  weekStart,
  type Workout,
} from './training';

const w = (id: string, day: string, entries: Workout['entries']): Workout => ({
  id,
  day,
  startedAt: `${day}T18:00:00.000Z`,
  endedAt: `${day}T19:00:00.000Z`,
  name: '',
  entries,
  notes: '',
});

describe('training', () => {
  it('starts weeks on Monday', () => {
    expect(weekStart('2026-12-13')).toBe('2026-12-07'); // Sunday
    expect(weekStart('2026-12-14')).toBe('2026-12-14'); // Monday
  });

  it("fills new sets with last time's numbers", () => {
    const log = [
      w('a', '2026-12-01', [{ exerciseId: 'back-squat', sets: [{ reps: 5, weight: 185, done: true }, { reps: 5, weight: 185, done: true }] }]),
      w('b', '2026-12-08', [{ exerciseId: 'back-squat', sets: [{ reps: 5, weight: 195, done: true }, { reps: 3, weight: 195, done: false }] }]),
    ];
    expect(prefill(log, 'back-squat', 3)).toEqual([
      { reps: 5, weight: 195, done: false },
      { reps: 5, weight: 195, done: false },
      { reps: 5, weight: 195, done: false },
    ]);
    expect(prefill(log, 'plank')).toHaveLength(3);
    const r = startWorkout(log, { id: 'r', name: 'Legs', items: [{ exerciseId: 'back-squat', sets: 2 }] });
    expect(r.name).toBe('Legs');
    expect(r.entries[0].sets).toHaveLength(2);
  });

  it('keeps only the sets ticked off when finishing', () => {
    const done = finishWorkout({
      id: 'x',
      startedAt: '2026-12-13T18:00:00.000Z',
      name: ' Push ',
      entries: [
        { exerciseId: 'bench-press', sets: [{ reps: 5, weight: 135, done: true }, { reps: 5, weight: 135, done: false }] },
        { exerciseId: 'dip', sets: [{ reps: 8, done: false }] },
      ],
    });
    expect(done.name).toBe('Push');
    expect(done.entries).toEqual([{ exerciseId: 'bench-press', sets: [{ reps: 5, weight: 135, done: true }] }]);
  });

  it('counts the parts of the gym used and the weeks in a row', () => {
    const log = [
      w('a', '2026-12-08', [{ exerciseId: 'pull-up', sets: [{ reps: 8, done: true }] }]),
      w('b', '2026-12-10', [{ exerciseId: 'run', sets: [{ distance: 3, seconds: 1700, done: true }] }]),
      w('c', '2026-12-02', []),
      w('d', '2026-12-03', []),
    ];
    expect([...stationsUsed(log.slice(0, 2), DEFAULT_SETTINGS)].sort()).toEqual(['outdoors', 'pullup']);
    expect(streak(log, 2, '2026-12-13')).toBe(2);
    expect(streak(log, 2, '2026-12-15')).toBe(2); // this week not met yet: still counting from last
    expect(streak(log, 3, '2026-12-13')).toBe(0);
  });

  it('scores sets and finds records', () => {
    expect(setScore({ reps: 5, weight: 150, done: true }, 'weight')).toBe(175);
    const log = [
      w('a', '2026-12-01', [{ exerciseId: 'run', sets: [{ distance: 3, seconds: 1800, done: true }] }]),
      w('b', '2026-12-05', [{ exerciseId: 'run', sets: [{ distance: 2, seconds: 1080, done: true }] }]),
    ];
    const prs = records(log, { id: 'run', name: 'Run', kind: 'cardio', station: 'outdoors' });
    expect(prs.map((p) => [p.label, p.day])).toEqual([
      ['Farthest', '2026-12-01'],
      ['Longest', '2026-12-01'],
      ['Fastest pace', '2026-12-05'],
    ]);
  });

  it('reads times as minutes, or m:ss', () => {
    expect(parseTime('25')).toBe(1500);
    expect(parseTime('1:30')).toBe(90);
    expect(parseTime('1:02:00')).toBe(3720);
    expect(parseTime('')).toBeUndefined();
    expect(parseTime('x')).toBeUndefined();
  });

  it('splits times into hour, minute and second boxes and back', () => {
    expect(timeParts(1680, true)).toEqual(['', '28', '00']);
    expect(timeParts(3725, true)).toEqual(['1', '02', '05']);
    expect(timeParts(3725, false)).toEqual(['', '62', '05']);
    expect(timeParts(undefined, true)).toEqual(['', '', '']);
    expect(partsTime(['', '28', '30'])).toBe(1710);
    expect(partsTime(['', '9', ''])).toBe(540);
    expect(partsTime(['1', '', ''])).toBe(3600);
    expect(partsTime(['', '', ''])).toBeUndefined();
  });
  it('logs a workout afterwards: filled-in sets count, and its length is the time of its sets', () => {
    const r = logWorkout(new Date('2026-12-15T09:00:00'));
    r.entries = [{ exerciseId: 'run', sets: [{ distance: 3.1, seconds: 1680, done: false }, { done: false }] }];
    const moved = moveToDay(r, '2026-12-13');
    const done = finishWorkout(moved);
    expect(done.day).toBe('2026-12-13');
    expect(new Date(done.startedAt).getDate()).toBe(13);
    expect((Date.parse(done.endedAt) - Date.parse(done.startedAt)) / 1000).toBe(1680);
    expect(done.entries[0].sets).toEqual([{ distance: 3.1, seconds: 1680, done: true }]);
    expect(finishWorkout({ ...moved, seconds: 3600 }).endedAt).toBe(new Date(Date.parse(moved.startedAt) + 3600000).toISOString());
  });

  it('finds personal bests against earlier workouts', () => {
    const log = [
      w('a', '2026-12-01', [{ exerciseId: 'bench-press', sets: [{ reps: 5, weight: 185, done: true }, { reps: 5, weight: 185, done: true }] }]),
      w('b', '2026-12-03', [{ exerciseId: 'run', sets: [{ distance: 3, seconds: 1800, done: true }] }]),
    ];
    const next = w('c', '2026-12-05', [
      { exerciseId: 'bench-press', sets: [{ reps: 7, weight: 185, done: true }, { reps: 3, weight: 195, done: true }, { reps: 5, weight: 185, done: true }] },
      { exerciseId: 'run', sets: [{ distance: 3, seconds: 1700, done: true }] },
      { exerciseId: 'dip', sets: [{ reps: 10, done: true }] },
    ]);
    const bests = personalBests([...log, next], next, DEFAULT_SETTINGS);
    expect(bests[0]).toEqual([{ set: 1, label: 'Heaviest' }, { set: 0, label: 'Most reps at 185 lb' }, { label: 'Most volume' }]);
    expect(bests[1]).toEqual([{ set: 0, label: 'Fastest pace' }]);
    expect(bests[2]).toEqual([]); // first time: nothing to beat
    expect(personalBests([...log, next], log[0], DEFAULT_SETTINGS)[0]).toEqual([]);
  });
  it('names a workout by what was done, and ticks off the kinds of workout', () => {
    const ent = (...ids: string[]) => ids.map((exerciseId) => ({ exerciseId, sets: [{ reps: 5, done: true }] }));
    expect(workoutTitle(w('a', '2026-12-15', ent('run')), DEFAULT_SETTINGS)).toBe('Run');
    expect(workoutTitle(w('a', '2026-12-15', ent('treadmill-run')), DEFAULT_SETTINGS)).toBe('Treadmill run');
    expect(workoutTitle(w('a', '2026-12-15', ent('leg-press', 'leg-curl', 'crunch')), DEFAULT_SETTINGS)).toBe('Legs + Abs');
    expect(workoutTitle(w('a', '2026-12-15', ent('lat-pulldown', 'preacher-curl-machine')), DEFAULT_SETTINGS)).toBe('Back and bis');
    expect(workoutTitle(w('a', '2026-12-15', ent('chest-press-machine', 'lateral-raise')), DEFAULT_SETTINGS)).toBe('Chest');
    expect(workoutTitle({ ...w('a', '2026-12-15', ent('run')), name: 'Long run' }, DEFAULT_SETTINGS)).toBe('Long run');
    expect(workoutTitle(w('a', '2026-12-15', []), DEFAULT_SETTINGS)).toBe('Workout');
    expect([...typesUsed([w('a', '2026-12-15', ent('run', 'leg-extension', 'yoga'))], DEFAULT_SETTINGS)].sort()).toEqual(['legs', 'run']);
  });
});
