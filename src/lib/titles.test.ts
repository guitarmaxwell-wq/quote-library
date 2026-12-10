import { describe, expect, it } from 'vitest';
import { shortTitle, titleExtras } from './titles';

describe('shortTitle', () => {
  it('drops bracketed publisher notes', () => {
    expect(shortTitle("Anna Karenina (Oprah's Book Club) (Penguin Classics Deluxe Edition)")).toBe('Anna Karenina');
    expect(shortTitle('The Idiot (Vintage Classics)')).toBe('The Idiot');
  });
  it('drops subtitles', () => {
    expect(
      shortTitle(
        'The Miracle Morning (Updated and Expanded Edition): The Not-So-Obvious Secret Guaranteed to Transform Your Life (Before 8AM)',
      ),
    ).toBe('The Miracle Morning');
  });
  it('leaves plain titles alone, and never returns nothing', () => {
    expect(shortTitle('Middlemarch')).toBe('Middlemarch');
    expect(shortTitle('(Untitled)')).toBe('(Untitled)');
  });
});

describe('titleExtras', () => {
  it('collects what the short title leaves out', () => {
    expect(titleExtras("Anna Karenina (Oprah's Book Club) (Penguin Classics Deluxe Edition)")).toEqual({
      subtitle: null,
      notes: ["Oprah's Book Club", 'Penguin Classics Deluxe Edition'],
    });
    expect(
      titleExtras(
        'The Miracle Morning (Updated and Expanded Edition): The Not-So-Obvious Secret Guaranteed to Transform Your Life (Before 8AM)',
      ),
    ).toEqual({
      subtitle: 'The Not-So-Obvious Secret Guaranteed to Transform Your Life',
      notes: ['Updated and Expanded Edition', 'Before 8AM'],
    });
    expect(titleExtras('Middlemarch')).toEqual({ subtitle: null, notes: [] });
  });
});
