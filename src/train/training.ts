import { addDays, dateOf, dayOf } from '../journal/days';

/** What a set records: weight × reps, reps alone, a time, or distance and time. */
export type Kind = 'weight' | 'reps' | 'time' | 'cardio';

/** A part of the gym. */
export interface Station {
  id: string;
  name: string;
}
export const STATIONS: Station[] = [
  { id: 'rack', name: 'Squat rack' },
  { id: 'bench', name: 'Bench' },
  { id: 'dumbbells', name: 'Dumbbells' },
  { id: 'cable', name: 'Cable tower' },
  { id: 'machines', name: 'Machines' },
  { id: 'pullup', name: 'Pull-up bar' },
  { id: 'kettlebell', name: 'Kettlebells' },
  { id: 'mat', name: 'Mat' },
  { id: 'treadmill', name: 'Treadmill' },
  { id: 'bike', name: 'Bike' },
  { id: 'rower', name: 'Rower' },
  { id: 'outdoors', name: 'Outdoors' },
];
export const stationName = (id: string) => STATIONS.find((s) => s.id === id)?.name ?? id;

export interface Exercise {
  id: string;
  name: string;
  kind: Kind;
  station: string;
}

const ex = (id: string, name: string, kind: Kind, station: string): Exercise => ({ id, name, kind, station });
export const EXERCISES: Exercise[] = [
  ex('back-squat', 'Back squat', 'weight', 'rack'),
  ex('front-squat', 'Front squat', 'weight', 'rack'),
  ex('deadlift', 'Deadlift', 'weight', 'rack'),
  ex('romanian-deadlift', 'Romanian deadlift', 'weight', 'rack'),
  ex('overhead-press', 'Overhead press', 'weight', 'rack'),
  ex('barbell-row', 'Barbell row', 'weight', 'rack'),
  ex('hip-thrust', 'Hip thrust', 'weight', 'rack'),
  ex('bench-press', 'Bench press', 'weight', 'bench'),
  ex('incline-bench', 'Incline bench press', 'weight', 'bench'),
  ex('skull-crusher', 'Skull crusher', 'weight', 'bench'),
  ex('db-bench', 'Dumbbell bench press', 'weight', 'dumbbells'),
  ex('db-incline', 'Incline dumbbell press', 'weight', 'dumbbells'),
  ex('db-shoulder-press', 'Dumbbell shoulder press', 'weight', 'dumbbells'),
  ex('db-row', 'Dumbbell row', 'weight', 'dumbbells'),
  ex('db-curl', 'Biceps curl', 'weight', 'dumbbells'),
  ex('hammer-curl', 'Hammer curl', 'weight', 'dumbbells'),
  ex('lateral-raise', 'Lateral raise', 'weight', 'dumbbells'),
  ex('goblet-squat', 'Goblet squat', 'weight', 'dumbbells'),
  ex('lunge', 'Lunge', 'weight', 'dumbbells'),
  ex('split-squat', 'Bulgarian split squat', 'weight', 'dumbbells'),
  ex('db-fly', 'Dumbbell fly', 'weight', 'dumbbells'),
  ex('arnold-press', 'Arnold press', 'weight', 'dumbbells'),
  ex('rear-delt-fly', 'Rear delt fly', 'weight', 'dumbbells'),
  ex('shrug', 'Shrug', 'weight', 'dumbbells'),
  ex('step-up', 'Step-up', 'weight', 'dumbbells'),
  ex('lat-pulldown', 'Lat pulldown', 'weight', 'cable'),
  ex('cable-row', 'Seated cable row', 'weight', 'cable'),
  ex('triceps-pushdown', 'Triceps pushdown', 'weight', 'cable'),
  ex('face-pull', 'Face pull', 'weight', 'cable'),
  ex('cable-fly', 'Cable fly', 'weight', 'cable'),
  ex('cable-curl', 'Cable curl', 'weight', 'cable'),
  ex('overhead-triceps', 'Overhead triceps extension', 'weight', 'cable'),
  ex('cable-lateral', 'Cable lateral raise', 'weight', 'cable'),
  ex('chest-press-machine', 'Bench press machine', 'weight', 'machines'),
  ex('shoulder-press-machine', 'Shoulder press machine', 'weight', 'machines'),
  ex('vertical-row', 'Vertical row machine', 'weight', 'machines'),
  ex('pec-deck', 'Pec deck', 'weight', 'machines'),
  ex('rear-delt-machine', 'Rear delt machine', 'weight', 'machines'),
  ex('preacher-curl-machine', 'Preacher curl machine', 'weight', 'machines'),
  ex('triceps-machine', 'Triceps extension machine', 'weight', 'machines'),
  ex('leg-press', 'Leg press', 'weight', 'machines'),
  ex('hack-squat', 'Hack squat', 'weight', 'machines'),
  ex('leg-extension', 'Leg extension', 'weight', 'machines'),
  ex('leg-curl', 'Leg curl', 'weight', 'machines'),
  ex('calf-raise-machine', 'Calf raise machine', 'weight', 'machines'),
  ex('hip-abduction', 'Hip abduction', 'weight', 'machines'),
  ex('hip-adduction', 'Hip adduction', 'weight', 'machines'),
  ex('ab-crunch-machine', 'Ab crunch machine', 'weight', 'machines'),
  ex('assisted-pull-up', 'Assisted pull-up', 'weight', 'machines'),
  ex('pull-up', 'Pull-up', 'reps', 'pullup'),
  ex('chin-up', 'Chin-up', 'reps', 'pullup'),
  ex('dip', 'Dip', 'reps', 'pullup'),
  ex('hanging-leg-raise', 'Hanging leg raise', 'reps', 'pullup'),
  ex('dead-hang', 'Dead hang', 'time', 'pullup'),
  ex('kb-swing', 'Kettlebell swing', 'weight', 'kettlebell'),
  ex('turkish-getup', 'Turkish get-up', 'weight', 'kettlebell'),
  ex('push-up', 'Push-up', 'reps', 'mat'),
  ex('sit-up', 'Sit-up', 'reps', 'mat'),
  ex('plank', 'Plank', 'time', 'mat'),
  ex('side-plank', 'Side plank', 'time', 'mat'),
  ex('stretching', 'Stretching', 'time', 'mat'),
  ex('crunch', 'Crunch', 'reps', 'mat'),
  ex('glute-bridge', 'Glute bridge', 'reps', 'mat'),
  ex('burpee', 'Burpee', 'reps', 'mat'),
  ex('mountain-climber', 'Mountain climber', 'reps', 'mat'),
  ex('yoga', 'Yoga', 'time', 'mat'),
  ex('treadmill-run', 'Treadmill run', 'cardio', 'treadmill'),
  ex('incline-walk', 'Incline walk', 'cardio', 'treadmill'),
  ex('bike-ride', 'Stationary bike', 'cardio', 'bike'),
  ex('row', 'Row', 'cardio', 'rower'),
  ex('run', 'Run', 'cardio', 'outdoors'),
  ex('walk', 'Walk', 'cardio', 'outdoors'),
  ex('hike', 'Hike', 'cardio', 'outdoors'),
  ex('cycle', 'Ride', 'cardio', 'outdoors'),
  ex('swim', 'Swim', 'cardio', 'outdoors'),
  ex('climbing', 'Climbing', 'time', 'outdoors'),
  ex('sport', 'Sport', 'time', 'outdoors'),
];

export interface SetEntry {
  reps?: number;
  weight?: number;
  /** Miles or kilometres, by the unit setting. */
  distance?: number;
  seconds?: number;
  done: boolean;
}
export interface Entry {
  exerciseId: string;
  sets: SetEntry[];
}
export interface Workout {
  id: string;
  day: string;
  startedAt: string;
  endedAt: string;
  name: string;
  entries: Entry[];
  notes: string;
}
export interface Routine {
  id: string;
  name: string;
  items: { exerciseId: string; sets: number }[];
}
export interface TrainingSettings {
  unit: 'lb' | 'kg';
  weeklyGoal: number;
  routines: Routine[];
  /** My own exercises, alongside the built-in ones. */
  exercises: Exercise[];
  /** Week start (a Monday) → the parts of the gym I mean to use that week. */
  plans: Record<string, string[]>;
  /** Rest between sets, in seconds; 0 means no rest timer. */
  restSeconds: number;
}
export const DEFAULT_SETTINGS: TrainingSettings = { unit: 'lb', weeklyGoal: 3, routines: [], exercises: [], plans: {}, restSeconds: 90 };

/** A workout in progress, kept on this device until it's finished. */
export interface Running {
  id: string;
  startedAt: string;
  name: string;
  entries: Entry[];
  /** Set when editing a workout already saved. */
  editing?: boolean;
  day?: string;
  endedAt?: string;
  notes?: string;
  /** The rest after a set: which set, and when it ends. */
  rest?: { entry: number; set: number; seconds: number; endsAt: number };
}

export const allExercises = (s: TrainingSettings) => [...EXERCISES, ...s.exercises];
export function exerciseOf(id: string, s: TrainingSettings): Exercise {
  return allExercises(s).find((e) => e.id === id) ?? { id, name: id, kind: 'weight', station: 'rack' };
}

const newestFirst = (a: Workout, b: Workout) => b.startedAt.localeCompare(a.startedAt);

/** The Monday a day's week starts on. */
export function weekStart(day: string): string {
  const d = dateOf(day);
  return addDays(day, -((d.getDay() + 6) % 7));
}
export const weekDays = (start: string) => Array.from({ length: 7 }, (_, i) => addDays(start, i));
export const inWeek = (workouts: Workout[], start: string) => {
  const end = addDays(start, 7);
  return workouts.filter((w) => w.day >= start && w.day < end);
};

/** The parts of the gym a set of workouts used. */
export function stationsUsed(workouts: Workout[], s: TrainingSettings): Set<string> {
  const out = new Set<string>();
  for (const w of workouts) for (const e of w.entries) if (e.sets.some((x) => x.done)) out.add(exerciseOf(e.exerciseId, s).station);
  return out;
}

/** Weeks in a row, up to this one, that met the goal (this week counts only once it's met). */
export function streak(workouts: Workout[], goal: number, today = dayOf()): number {
  if (goal <= 0) return 0;
  let start = weekStart(today);
  let n = inWeek(workouts, start).length >= goal ? 1 : 0;
  for (;;) {
    start = addDays(start, -7);
    if (inWeek(workouts, start).length >= goal) n++;
    else return n;
  }
}

/** The sets from the last time I did an exercise. */
export function lastSets(workouts: Workout[], exerciseId: string, before?: string): SetEntry[] {
  const w = [...workouts].sort(newestFirst).find((x) => (!before || x.startedAt < before) && x.entries.some((e) => e.exerciseId === exerciseId));
  return w?.entries.find((e) => e.exerciseId === exerciseId)?.sets.filter((x) => x.done) ?? [];
}

/** New sets for an exercise, filled in with last time's numbers. */
export function prefill(workouts: Workout[], exerciseId: string, count?: number): SetEntry[] {
  const last = lastSets(workouts, exerciseId);
  const n = count ?? (last.length || 3);
  return Array.from({ length: n }, (_, i) => {
    const { done: _d, ...nums } = last[Math.min(i, last.length - 1)] ?? { done: false };
    return { ...nums, done: false };
  });
}

/** Starts a workout, from a routine or empty. */
export function startWorkout(workouts: Workout[], routine?: Routine, now = new Date()): Running {
  return {
    id: crypto.randomUUID(),
    startedAt: now.toISOString(),
    name: routine?.name ?? '',
    entries: (routine?.items ?? []).map((it) => ({ exerciseId: it.exerciseId, sets: prefill(workouts, it.exerciseId, it.sets) })),
  };
}

/** Finishes a workout: only sets ticked off are kept, and exercises with none are dropped. */
export function finishWorkout(r: Running, now = new Date()): Workout {
  return {
    id: r.id,
    day: r.day ?? dayOf(new Date(r.startedAt)),
    startedAt: r.startedAt,
    endedAt: r.endedAt ?? now.toISOString(),
    name: r.name.trim(),
    entries: r.entries.map((e) => ({ ...e, sets: e.sets.filter((x) => x.done) })).filter((e) => e.sets.length),
    notes: r.notes ?? '',
  };
}

export function routineFrom(w: Workout, name: string): Routine {
  return { id: crypto.randomUUID(), name, items: w.entries.map((e) => ({ exerciseId: e.exerciseId, sets: e.sets.length })) };
}

export const minutesOf = (w: Workout) => Math.max(1, Math.round((Date.parse(w.endedAt) - Date.parse(w.startedAt)) / 60000));

/** One number to chart a set by: estimated one-rep max, reps, seconds, or distance. */
export function setScore(x: SetEntry, kind: Kind): number {
  switch (kind) {
    case 'weight':
      return x.weight && x.reps ? Math.round(x.weight * (1 + Math.min(x.reps, 12) / 30)) : (x.weight ?? 0);
    case 'reps':
      return x.reps ?? 0;
    case 'time':
      return x.seconds ?? 0;
    case 'cardio':
      return x.distance ?? (x.seconds ?? 0) / 60;
  }
}
export const SCORE_LABEL: Record<Kind, string> = { weight: 'Estimated max', reps: 'Most reps', time: 'Longest', cardio: 'Farthest' };

/** Each workout's best set for an exercise, oldest first. */
export function history(workouts: Workout[], exercise: Exercise): { day: string; workoutId: string; score: number; sets: SetEntry[] }[] {
  return workouts
    .filter((w) => w.entries.some((e) => e.exerciseId === exercise.id))
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .map((w) => {
      const sets = w.entries.filter((e) => e.exerciseId === exercise.id).flatMap((e) => e.sets);
      return { day: w.day, workoutId: w.id, score: Math.max(0, ...sets.map((x) => setScore(x, exercise.kind))), sets };
    });
}

/** Personal records: the heaviest weight, most reps in a set, longest, farthest, fastest pace. */
export function records(workouts: Workout[], exercise: Exercise): { label: string; set: SetEntry; day: string }[] {
  const all = workouts.flatMap((w) => w.entries.filter((e) => e.exerciseId === exercise.id).flatMap((e) => e.sets.map((set) => ({ set, day: w.day }))));
  const best = (label: string, f: (x: SetEntry) => number | undefined, lower = false) => {
    let top: { label: string; set: SetEntry; day: string } | null = null;
    let topV = 0;
    for (const a of all) {
      const v = f(a.set);
      if (!v) continue;
      if (!top || (lower ? v < topV : v > topV)) {
        top = { label, ...a };
        topV = v;
      }
    }
    return top ? [top] : [];
  };
  switch (exercise.kind) {
    case 'weight':
      return [...best('Heaviest', (x) => x.weight), ...best('Estimated max', (x) => setScore(x, 'weight'))];
    case 'reps':
      return best('Most reps', (x) => x.reps);
    case 'time':
      return best('Longest', (x) => x.seconds);
    case 'cardio':
      return [
        ...best('Farthest', (x) => x.distance),
        ...best('Longest', (x) => x.seconds),
        ...best('Fastest pace', (x) => (x.distance && x.seconds ? x.seconds / x.distance : undefined), true),
      ];
  }
}

export function clock(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

/** A set in a few characters, e.g. "5 × 185", "12", "1:30", "3.1 mi · 28:40". */
export function setText(x: SetEntry, kind: Kind, unit: 'lb' | 'kg'): string {
  const dist = unit === 'lb' ? 'mi' : 'km';
  switch (kind) {
    case 'weight':
      return x.weight ? `${x.reps ?? 0} × ${x.weight}` : `${x.reps ?? 0}`;
    case 'reps':
      return `${x.reps ?? 0}`;
    case 'time':
      return clock(x.seconds ?? 0);
    case 'cardio':
      return [x.distance ? `${x.distance} ${dist}` : '', x.seconds ? clock(x.seconds) : ''].filter(Boolean).join(' · ') || '—';
  }
}

/** Minutes trained on each day. */
export function minutesByDay(workouts: { day: string; startedAt: string; endedAt: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const w of workouts) out.set(w.day, (out.get(w.day) ?? 0) + minutesOf(w as Workout));
  return out;
}
