import { useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmButton } from '../components/ConfirmButton';
import { SignIn } from '../components/SignIn';
import { useHashRoute } from '../lib/router';
import { supabase, useSession } from '../lib/supabase';
import { THEME_LABELS, useTheme } from '../lib/theme';
import { longDate } from '../journal/days';
import { strike, unlockAudio } from './bell';
import { LENGTHS, clock, finish, minutesOf, remainingMs, type Running, type Sitting } from './sittings';
import { useSpirit } from './store';

/** Signed in (or no account configured): the app. Signed out: the sign-in page. */
export default function SpiritApp() {
  const { session, linkError } = useSession();
  if (supabase && session === undefined) return <p className="empty">Opening…</p>;
  if (supabase && !session) return <SignIn linkError={linkError} title="Spirit" motto={null} />;
  const userId = session?.user.id ?? null;
  return <Spirit key={userId ?? 'local'} userId={userId} />;
}

const RUNNING_KEY = 'spirit:running';
function readRunning(): Running | null {
  try {
    const raw = localStorage.getItem(RUNNING_KEY);
    return raw ? (JSON.parse(raw) as Running) : null;
  } catch {
    return null;
  }
}
function writeRunning(r: Running | null) {
  try {
    if (r) localStorage.setItem(RUNNING_KEY, JSON.stringify(r));
    else localStorage.removeItem(RUNNING_KEY);
  } catch {
    /* ignore */
  }
}

/** Keeps the screen on during a sitting, where the phone allows it. */
function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        const l = await navigator.wakeLock.request('screen');
        if (cancelled) void l.release();
        else lock = l;
      } catch {
        /* not allowed right now */
      }
    };
    void request();
    const onFront = () => {
      if (document.visibilityState === 'visible') void request();
    };
    document.addEventListener('visibilitychange', onFront);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onFront);
      void lock?.release();
    };
  }, [on]);
}

function Spirit({ userId }: { userId: string | null }) {
  const { sittings, settings, state, loaded, addSitting, saveSettings, retry } = useSpirit(userId);
  const route = useHashRoute();
  const { theme, cycle } = useTheme();
  const [running, setRunning] = useState<Running | null>(readRunning);
  const [done, setDone] = useState<Sitting | null>(null);
  const [now, setNow] = useState(Date.now());
  useWakeLock(!!running);
  // The sitting in progress, for the ticks below; cleared the moment it ends.
  const runningRef = useRef(running);
  useEffect(() => {
    runningRef.current = running;
  }, [running]);

  const end = (r: Running, at: number, bell: boolean) => {
    // Only once per sitting, however many ticks notice it's over.
    if (runningRef.current !== r) return;
    runningRef.current = null;
    writeRunning(null);
    setRunning(null);
    const s = finish(r, at);
    if (s) addSitting(s);
    if (bell) strike();
    setDone(s);
  };

  useEffect(() => {
    if (!running) return;
    const tick = () => {
      const r = runningRef.current;
      if (!r) return;
      const t = Date.now();
      setNow(t);
      if (remainingMs(r, t) <= 0) end(r, t, true);
    };
    tick();
    const id = window.setInterval(tick, 250);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running]);

  const begin = () => {
    unlockAudio();
    strike();
    const r: Running = { startedAt: Date.now(), minutes: settings.minutes, intention: settings.intention.trim() };
    runningRef.current = r;
    writeRunning(r);
    setDone(null);
    setNow(r.startedAt);
    setRunning(r);
  };

  if (running) {
    const left = remainingMs(running, now);
    const total = running.minutes * 60_000;
    return (
      <main className="page spirit sitting">
        <div className="sit-clock" role="timer" aria-live="off">
          {clock(left)}
        </div>
        <div className="sit-progress" aria-hidden>
          <span style={{ width: `${(100 * (total - left)) / total}%` }} />
        </div>
        <div className="sit-end">
          <ConfirmButton label="End" message="End this sitting now?" confirmLabel="End" onConfirm={() => end(running, Date.now(), false)} />
        </div>
      </main>
    );
  }

  const tab = route.startsWith('/sittings') ? 'sittings' : 'sit';
  return (
    <>
      <main className="page spirit">
        <div className="masthead">
          <a className="home-link" href="/home/">Home</a>
          <button className="edition-toggle" onClick={cycle}>
            {THEME_LABELS[theme]}
          </button>
          <h1 className="masthead-title">Spirit</h1>
          <div className="dateline">
            <span>Vol. I</span>
            <span>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</span>
            <span>
              {sittings.length} {sittings.length === 1 ? 'Sitting' : 'Sittings'}
            </span>
          </div>
        </div>
        {!loaded ? (
          <p className="empty">Fetching your sittings…</p>
        ) : tab === 'sittings' ? (
          <SittingLog sittings={sittings} />
        ) : done ? (
          <div className="sit-done">
            <p className="sit-done-mins">
              {minutesOf(done.seconds)} {minutesOf(done.seconds) === 1 ? 'minute' : 'minutes'}
            </p>
            <button className="button" onClick={() => setDone(null)}>
              Done
            </button>
          </div>
        ) : (
          <div className="sit-ready">
            <Intention value={settings.intention} onSave={(intention) => saveSettings({ intention })} />
            <div className="sit-lengths" role="radiogroup" aria-label="Minutes">
              {LENGTHS.map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={settings.minutes === m}
                  className={settings.minutes === m ? 'chip on' : 'chip'}
                  onClick={() => saveSettings({ minutes: m })}
                >
                  {m}
                </button>
              ))}
            </div>
            <button className="button sit-begin" onClick={begin}>
              Begin
            </button>
          </div>
        )}
      </main>
      {(state === 'saving' || state === 'offline') && (
        <div className={state === 'saving' ? 'tag-status quiet' : 'tag-status error'} role="status">
          {state === 'saving' ? (
            <span>Saving…</span>
          ) : (
            <>
              <span>Can't reach your account. Sittings are kept on this device until they can be saved.</span>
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
        <a href="#/" className={tab === 'sit' ? 'active' : ''}>Sit</a>
        <a href="#/sittings" className={tab === 'sittings' ? 'active' : ''}>Sittings</a>
      </nav>
    </>
  );
}

/** The words said before each sitting. Shown to read; Edit tucked below. */
function Intention({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [editing, setEditing] = useState(!value.trim());
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!editing) setDraft(value);
  }, [value, editing]);

  if (editing) {
    return (
      <div className="intention-edit">
        <textarea rows={5} value={draft} placeholder="Intention" aria-label="Intention" onChange={(e) => setDraft(e.target.value)} />
        <div className="intention-actions">
          <button
            className="button"
            disabled={draft.trim() === value.trim()}
            onClick={() => {
              onSave(draft.trim());
              setEditing(!draft.trim());
            }}
          >
            Save
          </button>
          {value.trim() && (
            <button className="button secondary" onClick={() => (setDraft(value), setEditing(false))}>
              Cancel
            </button>
          )}
        </div>
      </div>
    );
  }
  return (
    <div className="intention">
      <p className="intention-text">{value}</p>
      <button className="link intention-edit-link" onClick={() => setEditing(true)}>
        Edit
      </button>
    </div>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

/** Every sitting, newest first, grouped by day. An intention is shown where it changed. */
function SittingLog({ sittings }: { sittings: Sitting[] }) {
  const byDay = useMemo(() => {
    const out: { day: string; items: Sitting[] }[] = [];
    for (const s of sittings) {
      const last = out[out.length - 1];
      if (last?.day === s.day) last.items.push(s);
      else out.push({ day: s.day, items: [s] });
    }
    return out;
  }, [sittings]);

  if (!sittings.length) return <p className="empty">No sittings yet.</p>;
  return (
    <div className="sit-log">
      {byDay.map(({ day, items }) => {
        const total = minutesOf(items.reduce((n, s) => n + s.seconds, 0));
        return (
          <section key={day} className="sit-day">
            <header>
              <h2>{longDate(day)}</h2>
              <span>{total} min</span>
            </header>
            {items.map((s) => {
              const older = sittings[sittings.indexOf(s) + 1];
              const changed = s.intention && s.intention !== older?.intention;
              return (
                <div key={s.id} className="sit-row">
                  <div className="sit-row-line">
                    <span>{timeOf(s.startedAt)}</span>
                    <span>
                      {minutesOf(s.seconds)} min
                      {s.seconds < s.plannedMinutes * 60 && <span className="muted"> of {s.plannedMinutes}</span>}
                    </span>
                  </div>
                  {changed && <p className="sit-intention">{s.intention}</p>}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
