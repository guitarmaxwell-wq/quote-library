import { describe, expect, it } from 'vitest';
import { clock, finish, minutesByDay, remainingMs } from './sittings';

const start = new Date(2026, 11, 13, 7, 0, 0).getTime();
const run = { startedAt: start, minutes: 20, intention: 'Be here.' };

describe('sittings', () => {
  it('counts down from the planned length and stops at zero', () => {
    expect(remainingMs(run, start)).toBe(20 * 60_000);
    expect(remainingMs(run, start + 5 * 60_000)).toBe(15 * 60_000);
    expect(remainingMs(run, start + 99 * 60_000)).toBe(0);
  });

  it('logs the full length when it runs out, even if noticed later', () => {
    const s = finish(run, start + 45 * 60_000, 'x')!;
    expect(s).toMatchObject({ id: 'x', day: '2026-12-13', seconds: 1200, plannedMinutes: 20, intention: 'Be here.' });
  });

  it('logs the time actually sat when ended early', () => {
    expect(finish(run, start + 7 * 60_000 + 30_000)!.seconds).toBe(450);
  });

  it('drops a false start under a minute', () => {
    expect(finish(run, start + 20_000)).toBeNull();
  });

  it('formats the clock', () => {
    expect(clock(20 * 60_000)).toBe('20:00');
    expect(clock(245_000)).toBe('4:05');
    expect(clock(400)).toBe('0:01');
  });

  it('adds up minutes per day', () => {
    const m = minutesByDay([
      { day: '2026-12-13', seconds: 600 },
      { day: '2026-12-13', seconds: 1200 },
      { day: '2026-12-12', seconds: 70 },
    ]);
    expect(m.get('2026-12-13')).toBe(30);
    expect(m.get('2026-12-12')).toBe(1);
  });
});
