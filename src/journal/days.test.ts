import { describe, expect, it } from 'vitest';
import { addDays, daysWithSomething, emptyDay, finishedByDay, isDay, monthGrid, surname, type JournalBook } from './days';

const book = (id: string, finishedOn: string[], hidden = false): JournalBook => ({
  id,
  title: id,
  author: 'Fyodor Dostoevsky',
  coverUrl: null,
  finishedOn,
  hidden,
});

describe('journal days', () => {
  it('steps across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('accepts only real dates', () => {
    expect(isDay('2026-12-13')).toBe(true);
    expect(isDay('2026-02-30')).toBe(false);
    expect(isDay('nope')).toBe(false);
  });

  it('lays out December 2026 starting on a Tuesday', () => {
    const weeks = monthGrid(2026, 11);
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05']);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });

  it('lists days with writing, a mood, gratitude or a finished book, newest first', () => {
    const days = new Map([
      ['2026-12-01', { ...emptyDay('2026-12-01'), mood: 5 }],
      ['2026-12-02', emptyDay('2026-12-02')],
      ['2026-12-05', { ...emptyDay('2026-12-05'), grateful: 'Coffee' }],
    ]);
    const finished = finishedByDay([book('a', ['2026-12-03']), book('hidden', ['2026-12-04'], true)]);
    expect(daysWithSomething(days, finished)).toEqual(['2026-12-05', '2026-12-03', '2026-12-01']);
  });

  it('shows a book once on a day even if the date was entered twice', () => {
    expect(finishedByDay([book('a', ['2026-12-03', '2026-12-03'])]).get('2026-12-03')).toHaveLength(1);
  });

  it('takes the surname of the first author', () => {
    expect(surname('Fyodor Dostoevsky; Richard Pevear')).toBe('Dostoevsky');
    expect(surname(null)).toBe('');
  });
});
