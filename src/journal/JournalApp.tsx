import { useMemo } from 'react';
import { SignIn } from '../components/SignIn';
import { navigate, useHashRoute } from '../lib/router';
import { supabase, useSession } from '../lib/supabase';
import { THEME_LABELS, useTheme, type ThemeChoice } from '../lib/theme';
import { Calendar } from './Calendar';
import { DayEditor, DaySummary } from './Day';
import { addDays, dayOf, daysWithSomething, emptyDay, finishedByDay, isDay, longDate } from './days';
import { useJournal } from './store';
import { minutesByDay } from '../spirit/sittings';
import { countByDay } from './days';
import { minutesByDay as trainedMinutes } from '../train/training';

/** Signed in (or no account configured): the journal. Signed out: the sign-in page. */
export default function JournalApp() {
  const { session, linkError } = useSession();
  if (supabase && session === undefined) return <p className="empty">Opening the journal…</p>;
  if (supabase && !session) return <SignIn linkError={linkError} title="The Journal" motto={null} />;
  const userId = session?.user.id ?? null;
  return <Journal key={userId ?? 'local'} userId={userId} />;
}

function Journal({ userId }: { userId: string | null }) {
  const { days, books, sittings, paintedOn, trained, state, loaded, saveDay, retry } = useJournal(userId);
  const route = useHashRoute();
  const { theme, cycle } = useTheme();
  const today = dayOf();
  const finished = useMemo(() => finishedByDay(books), [books]);
  const sat = useMemo(() => minutesByDay(sittings), [sittings]);
  const painted = useMemo(() => countByDay(paintedOn), [paintedOn]);
  const workedOut = useMemo(() => trainedMinutes(trained), [trained]);
  const listed = useMemo(
    () => daysWithSomething(days, finished, new Map([...painted, ...workedOut, ...sat])),
    [days, finished, sat, painted, workedOut],
  );
  const get = (day: string) => days.get(day) ?? emptyDay(day);

  let page;
  let tab: 'today' | 'calendar' = 'today';
  if (route.startsWith('/day/')) {
    const day = route.slice(5);
    page = isDay(day) ? (
      <div className="jday-page">
        <button className="link back" onClick={() => navigate('/')}>
          ‹ Back
        </button>
        <nav className="jday-steps">
          {/* Stepping between days replaces the page rather than adding to history, so the
              phone's swipe-back doesn't walk back through every day visited. */}
          <a href={`#/day/${addDays(day, -1)}`} aria-label="The day before" onClick={stepTo(addDays(day, -1))}>
            ‹
          </a>
          <h1 className="page-title">{longDate(day)}</h1>
          {day < today ? (
            <a href={`#/day/${addDays(day, 1)}`} aria-label="The day after" onClick={stepTo(addDays(day, 1))}>
              ›
            </a>
          ) : (
            <span />
          )}
        </nav>
        <DayEditor key={day} data={get(day)} finished={finished.get(day) ?? []} satMinutes={sat.get(day)} paintings={painted.get(day)} trainMinutes={workedOut.get(day)} onSave={saveDay} />
      </div>
    ) : (
      <p className="empty">No such day.</p>
    );
  } else if (route.startsWith('/calendar')) {
    tab = 'calendar';
    page = <Calendar month={route.slice(10)} today={today} days={days} finished={finished} sat={sat} painted={painted} trained={workedOut} />;
  } else {
    const past = listed.filter((d) => d < today);
    page = (
      <>
        <Masthead count={listed.length} theme={theme} onTheme={cycle} />
        <DayEditor key={today} data={get(today)} finished={finished.get(today) ?? []} satMinutes={sat.get(today)} paintings={painted.get(today)} trainMinutes={workedOut.get(today)} onSave={saveDay} />
        {past.length > 0 && (
          <div className="jpast">
            {past.map((day) => (
              <DaySummary key={day} data={get(day)} finished={finished.get(day) ?? []} satMinutes={sat.get(day)} paintings={painted.get(day)} trainMinutes={workedOut.get(day)} />
            ))}
          </div>
        )}
      </>
    );
  }

  return (
    <>
      <main className="page journal">{loaded ? page : <p className="empty">Fetching your journal…</p>}</main>
      {(state === 'saving' || state === 'offline') && (
        <div className={state === 'saving' ? 'tag-status quiet' : 'tag-status error'} role="status">
          {state === 'saving' ? (
            <span>Saving…</span>
          ) : (
            <>
              <span>Can't reach your account. What you write is kept on this device until it can be saved.</span>
              <span className="tag-status-actions">
                <button className="link" onClick={() => void retry()}>
                  Retry
                </button>
              </span>
            </>
          )}
        </div>
      )}
      <nav className="tabbar" aria-label="Main">
        <a href="#/" className={tab === 'today' ? 'active' : ''}>Today</a>
        <a href="#/calendar" className={tab === 'calendar' ? 'active' : ''}>Calendar</a>
      </nav>
    </>
  );
}

const stepTo = (day: string) => (e: React.MouseEvent) => {
  e.preventDefault();
  location.replace(`#/day/${day}`);
};

function Masthead({ count, theme, onTheme }: { count: number; theme: ThemeChoice; onTheme: () => void }) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  return (
    <div className="masthead">
      <a className="home-link" href="/home/">Home</a>
      <button className="edition-toggle" onClick={onTheme}>
        {THEME_LABELS[theme]}
      </button>
      <h1 className="masthead-title">The Journal</h1>
      <div className="dateline">
        <span>Vol. I</span>
        <span>{today}</span>
        <span>
          {count} {count === 1 ? 'Day' : 'Days'}
        </span>
      </div>
    </div>
  );
}
