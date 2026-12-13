import { describe, expect, it } from 'vitest';
import { finishedByDay, frameOf, hangSize, wallChanges, wallOrder, type Painting } from './paintings';

const p = (id: string, extra: Partial<Painting> = {}): Painting => ({
  id,
  title: id,
  finishedOn: null,
  medium: 'Acrylic',
  widthIn: null,
  heightIn: null,
  imagePath: null,
  thumbPath: null,
  imageW: null,
  imageH: null,
  notes: [],
  stepIds: [],
  wallPosition: null,
  createdAt: '2026-12-01T00:00:00Z',
  ...extra,
});

describe('the wall', () => {
  it('hangs new paintings first (newest first), then the ones I placed in my order', () => {
    const order = wallOrder([
      p('placed1', { wallPosition: 1 }),
      p('old', { finishedOn: '2026-11-01' }),
      p('placed0', { wallPosition: 0 }),
      p('new', { finishedOn: '2026-12-10' }),
    ]).map((x) => x.id);
    expect(order).toEqual(['new', 'old', 'placed0', 'placed1']);
  });

  it('saves only positions that changed', () => {
    const ps = [p('a', { wallPosition: 0 }), p('b', { wallPosition: 1 }), p('c')];
    expect(wallChanges(ps, ['a', 'c', 'b'])).toEqual([
      { id: 'c', wallPosition: 1 },
      { id: 'b', wallPosition: 2 },
    ]);
  });

  it('sizes by real inches, keeping small ones visible', () => {
    expect(hangSize(p('a', { widthIn: 16, heightIn: 20 }), 10)).toEqual({ w: 160, h: 200 });
    expect(hangSize(p('tiny', { widthIn: 4, heightIn: 4 }), 6)).toEqual({ w: 52, h: 52 });
  });

  it('uses the photo shape when the size is unknown', () => {
    expect(hangSize(p('a', { imageW: 2000, imageH: 1000 }), 10)).toEqual({ w: 120, h: 60 });
  });

  it('gives a painting the same frame every time', () => {
    expect(frameOf('abc')).toBe(frameOf('abc'));
  });

  it('counts paintings finished per day', () => {
    expect(finishedByDay([{ finishedOn: '2026-12-01' }, { finishedOn: '2026-12-01' }, { finishedOn: null }]).get('2026-12-01')).toBe(2);
  });
});
