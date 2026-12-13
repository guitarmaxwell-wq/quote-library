import { useEffect, useState, type ReactNode } from 'react';
import { addDays, dayOf, MOODS } from '../journal/days';
import { supabase, useSession } from '../lib/supabase';
import { THEME_LABELS, useTheme } from '../lib/theme';

interface Glance {
  booksThisYear?: number;
  wroteToday?: boolean;
  mood?: number | null;
  satMinutes?: number;
  paintings?: number;
  workouts?: number;
  goal?: number;
}

const read = <T,>(key: string): T | null => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

/** Monday of this week. */
const monday = () => {
  const d = new Date();
  return addDays(dayOf(d), -((d.getDay() + 6) % 7));
};

/** A line from each app about where things stand today. */
async function glance(signedIn: boolean): Promise<Glance> {
  const today = dayOf();
  const week = monday();
  const year = `${today.slice(0, 4)}-01-01`;
  if (!supabase || !signedIn) {
    // Without an account (testing), each app keeps its things in this browser.
    const lib = read<{ books?: { finishedOn?: string[] }[] }>('quote-library:v1');
    const jd = read<{ days?: { day: string; entries: unknown[]; mood: number | null }[] }>('journal:v1');
    const sp = read<{ sittings?: { day: string; seconds: number }[] }>('spirit:v1');
    const pa = read<{ paintings?: unknown[] }>('paint:v1');
    const tr = read<{ workouts?: { day: string }[]; settings?: { weeklyGoal?: number } }>('train:v1');
    const day = jd?.days?.find((d) => d.day === today);
    return {
      booksThisYear: lib?.books?.filter((b) => b.finishedOn?.some((f) => f >= year)).length,
      wroteToday: !!day?.entries.length,
      mood: day?.mood ?? null,
      satMinutes: Math.round((sp?.sittings ?? []).filter((s) => s.day >= week).reduce((t, s) => t + s.seconds, 0) / 60),
      paintings: pa?.paintings?.length,
      workouts: tr?.workouts?.filter((w) => w.day >= week).length,
      goal: tr?.settings?.weeklyGoal ?? 3,
    };
  }
  const db = supabase;
  const [books, jday, sits, paints, works, goal] = await Promise.all([
    db.from('books').select('finished_on'),
    db.from('journal_days').select('entries,mood').eq('day', today).maybeSingle(),
    db.from('sittings').select('seconds').gte('day', week),
    db.from('paintings').select('id', { count: 'exact', head: true }),
    db.from('workouts').select('id', { count: 'exact', head: true }).gte('day', week),
    db.from('training_settings').select('weekly_goal').maybeSingle(),
  ]);
  return {
    booksThisYear: books.error ? undefined : (books.data as { finished_on: string[] | null }[]).filter((b) => b.finished_on?.some((f) => f >= year)).length,
    wroteToday: jday.error ? undefined : !!(jday.data as { entries: unknown[] } | null)?.entries?.length,
    mood: jday.error ? undefined : ((jday.data as { mood: number | null } | null)?.mood ?? null),
    satMinutes: sits.error ? undefined : Math.round((sits.data as { seconds: number }[]).reduce((t, s) => t + s.seconds, 0) / 60),
    paintings: paints.error ? undefined : (paints.count ?? 0),
    workouts: works.error ? undefined : (works.count ?? 0),
    goal: goal.error ? undefined : ((goal.data as { weekly_goal: number } | null)?.weekly_goal ?? 3),
  };
}

const ICON = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const ICONS: Record<string, ReactNode> = {
  library: (
    <svg viewBox="0 0 48 48" {...ICON}>
      <rect x="6" y="10" width="7" height="30" />
      <rect x="13" y="6" width="8" height="34" />
      <rect x="21" y="12" width="6" height="28" />
      <path d="M29 14l6-2 7 27-6 2z" />
      <path d="M4 40h40" />
    </svg>
  ),
  journal: (
    <svg viewBox="0 0 48 48" {...ICON}>
      <rect x="10" y="6" width="28" height="36" rx="1" />
      <path d="M15 6v36M20 15h12M20 21h12M20 27h8" />
    </svg>
  ),
  spirit: (
    <svg viewBox="0 0 48 48" {...ICON}>
      <path d="M38 17a16 16 0 1 0 1 13" strokeWidth="3" />
    </svg>
  ),
  paint: (
    <svg viewBox="0 0 48 48" {...ICON}>
      <rect x="8" y="6" width="32" height="24" />
      <path d="M12 26l8-9 6 6 4-4 6 7" />
      <path d="M16 30l-5 13M32 30l5 13M24 30v10" />
    </svg>
  ),
  train: (
    <svg viewBox="0 0 48 48" {...ICON}>
      <path d="M14 24h20" strokeWidth="2.5" />
      <rect x="8" y="14" width="6" height="20" rx="1" />
      <rect x="34" y="14" width="6" height="20" rx="1" />
      <path d="M4 20v8M44 20v8" />
    </svg>
  ),
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Every app on one page, each with a line on where it stands. */
export default function HomeApp() {
  const { session } = useSession();
  const { theme, cycle } = useTheme();
  const [g, setG] = useState<Glance>({});
  const signedIn = !!session;

  useEffect(() => {
    if (session === undefined) return;
    let live = true;
    const load = () => void glance(signedIn).then((x) => live && setG(x));
    load();
    const onFront = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onFront);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', onFront);
    };
  }, [session, signedIn]);

  const apps: { id: string; href: string; name: string; line?: string }[] = [
    { id: 'library', href: '/', name: 'The Library', line: g.booksThisYear === undefined ? undefined : `${plural(g.booksThisYear, 'book')} finished this year` },
    {
      id: 'journal',
      href: '/journal/',
      name: 'The Journal',
      line: g.wroteToday === undefined ? undefined : [g.wroteToday ? 'Written today' : 'Nothing written today', g.mood ? MOODS[g.mood - 1] : ''].filter(Boolean).join(' · '),
    },
    { id: 'spirit', href: '/spirit/', name: 'Spirit', line: g.satMinutes === undefined ? undefined : `${g.satMinutes} min this week` },
    { id: 'paint', href: '/paint/', name: 'The Gallery', line: g.paintings === undefined ? undefined : `${plural(g.paintings, 'painting')} on the wall` },
    { id: 'train', href: '/train/', name: 'Training', line: g.workouts === undefined ? undefined : `${g.workouts} of ${g.goal} workouts this week` },
  ];

  return (
    <main className="page home">
      <div className="masthead">
        <button className="edition-toggle" onClick={cycle}>
          {THEME_LABELS[theme]}
        </button>
        <h1 className="masthead-title">The Commonplace</h1>
        <div className="dateline">
          <span>Vol. I</span>
          <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
          <span>Five Sections</span>
        </div>
      </div>
      <nav className="app-cards" aria-label="Apps">
        {apps.map((a) => (
          <a key={a.id} className={`app-card app-${a.id}`} href={a.href}>
            <span className="app-icon" aria-hidden>
              {ICONS[a.id]}
            </span>
            <span className="app-name">{a.name}</span>
            <span className="app-line">{a.line ?? ' '}</span>
          </a>
        ))}
      </nav>
    </main>
  );
}
