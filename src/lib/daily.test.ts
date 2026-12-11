import { describe, expect, it } from 'vitest';
import { dayKey, holidayOn, pickDailyQuote } from './daily';
import type { Quote } from './types';

const quote = (id: string, over: Partial<Quote> = {}): Quote => ({
  id,
  bookId: 'b',
  sourceKey: 'k',
  text: `Quote ${id}`,
  title: null,
  subjects: [],
  autoSubjects: [],
  embedding: null,
  tagVersion: null,
  page: null,
  locationStart: null,
  locationEnd: null,
  highlightedAt: null,
  kindleNoteRaw: null,
  titleEdited: false,
  subjectsEdited: false,
  favorite: false,
  personalNote: null,
  notes: [],
  folderIds: [],
  ideaIds: [],
  removed: false,
  marks: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

const quotes = Array.from({ length: 20 }, (_, i) => quote(`q${String(i).padStart(2, '0')}`));
const addDays = (day: string, n: number) => dayKey(new Date(Date.parse(`${day}T12:00:00`) + n * 86400000));

describe('pickDailyQuote', () => {
  it('picks the same quote for the same day (every device agrees)', () => {
    expect(pickDailyQuote(quotes, [], '2026-12-09', null)?.id).toBe(pickDailyQuote([...quotes].reverse(), [], '2026-12-09', null)?.id);
  });

  it('never repeats a quote within 60 days', () => {
    const many = Array.from({ length: 80 }, (_, i) => quote(`m${String(i).padStart(2, '0')}`));
    const history: { day: string; quoteId: string }[] = [];
    let day = '2026-01-01';
    for (let i = 0; i < 200; i++) {
      const q = pickDailyQuote(many, history, day, null)!;
      const last = [...history].reverse().find((h) => h.quoteId === q.id);
      if (last) expect((Date.parse(day) - Date.parse(last.day)) / 86400000).toBeGreaterThanOrEqual(60);
      history.push({ day, quoteId: q.id });
      day = addDays(day, 1);
    }
  });

  it('with a small library, reuses the quote shown longest ago', () => {
    const three = quotes.slice(0, 3);
    const history = [
      { day: '2026-12-06', quoteId: three[0].id },
      { day: '2026-12-07', quoteId: three[1].id },
      { day: '2026-12-08', quoteId: three[2].id },
    ];
    expect(pickDailyQuote(three, history, '2026-12-09', null)?.id).toBe(three[0].id);
  });

  it('prefers a quote that suits the holiday', () => {
    const thankful = quote('zz-thanks', { autoSubjects: ['gratitude'] });
    const thanksgiving = holidayOn(new Date(2026, 10, 26))!;
    expect(thanksgiving.name).toBe('Thanksgiving');
    expect(pickDailyQuote([...quotes, thankful], [], '2026-11-26', thanksgiving)?.id).toBe('zz-thanks');
  });

  it('falls back to any quote when none suits the holiday', () => {
    expect(pickDailyQuote(quotes, [], '2026-12-25', holidayOn(new Date(2026, 11, 25)))).not.toBeNull();
  });
});

describe('holidayOn', () => {
  it('knows the moving holidays', () => {
    expect(holidayOn(new Date(2026, 10, 26))?.name).toBe('Thanksgiving'); // 4th Thursday of November 2026
    expect(holidayOn(new Date(2027, 2, 28))?.name).toBe('Easter'); // Easter 2027: March 28
    expect(holidayOn(new Date(2026, 4, 10))?.name).toBe("Mother's Day"); // 2nd Sunday of May 2026
    expect(holidayOn(new Date(2026, 5, 21))?.name).toBe("Father's Day"); // 3rd Sunday of June 2026
  });
  it('is quiet on ordinary days', () => {
    expect(holidayOn(new Date(2026, 11, 9))).toBeNull();
  });
});
