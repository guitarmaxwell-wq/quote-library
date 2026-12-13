import { navigate } from '../lib/router';
import { MOODS, dateOf, isEmptyDay, monthGrid, type JournalBook, type JournalDay } from './days';

interface Props {
  /** "2026-12", or empty for this month. */
  month: string;
  today: string;
  days: Map<string, JournalDay>;
  finished: Map<string, JournalBook[]>;
  /** Minutes meditated, by day. */
  sat: Map<string, number>;
  /** Paintings finished, by day. */
  painted: Map<string, number>;
  /** Minutes trained, by day. */
  trained: Map<string, number>;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

/** A month at a glance: each day tinted by its mood, marked when written in or a book was finished. */
export function Calendar({ month, today, days, finished, sat, painted, trained }: Props) {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  const now = dateOf(today);
  const year = m ? Number(m[1]) : now.getFullYear();
  const mon = m ? Number(m[2]) - 1 : now.getMonth();
  const key = (y: number, mo: number) => {
    const d = new Date(y, mo, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  const isThisMonth = year === now.getFullYear() && mon === now.getMonth();
  const title = new Date(year, mon, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  return (
    <div className="jcal">
      <nav className="jcal-head">
        <button className="link" aria-label="Previous month" onClick={() => navigate(`/calendar/${key(year, mon - 1)}`)}>
          ‹
        </button>
        <h1 className="page-title">{title}</h1>
        {isThisMonth ? (
          <span />
        ) : (
          <button className="link" aria-label="Next month" onClick={() => navigate(`/calendar/${key(year, mon + 1)}`)}>
            ›
          </button>
        )}
      </nav>
      <div className="jcal-grid" role="grid">
        {WEEKDAYS.map((w, i) => (
          <div key={i} className="jcal-weekday" aria-hidden>
            {w}
          </div>
        ))}
        {monthGrid(year, mon)
          .flat()
          .map((day, i) => {
            if (!day) return <div key={i} />;
            const d = days.get(day);
            const wrote = !!d && !isEmptyDay({ ...d, mood: null });
            const books = finished.get(day) ?? [];
            const mins = sat.get(day);
            const paints = painted.get(day);
            const lift = trained.get(day);
            const label = [day, d?.mood ? MOODS[d.mood - 1] : null, wrote ? 'written in' : null, books.length ? 'finished a book' : null, mins ? `meditated ${mins} minutes` : null, paints ? 'finished a painting' : null, lift ? `trained ${lift} minutes` : null]
              .filter(Boolean)
              .join(', ');
            return (
              <button
                key={day}
                className={['jcal-day', d?.mood ? 'has-mood' : '', day === today ? 'today' : ''].join(' ')}
                style={d?.mood ? { ['--mood' as string]: `var(--mood-${d.mood})` } : undefined}
                disabled={day > today}
                aria-label={label}
                onClick={() => navigate(`/day/${day}`)}
              >
                <span className="jcal-num">{Number(day.slice(8))}</span>
                <span className="jcal-marks">
                  {wrote && <span className="jcal-dot" />}
                  {books.length > 0 && <span className="jcal-book" />}
                  {mins && <span className="jcal-sit" />}
                  {paints && <span className="jcal-paint" />}
                  {lift && <span className="jcal-train" />}
                </span>
              </button>
            );
          })}
      </div>
    </div>
  );
}
