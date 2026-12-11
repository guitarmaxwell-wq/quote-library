import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { colorsOf, inkOn } from '../lib/covers';
import { authorLabel } from '../lib/query';
import { navigate } from '../lib/router';
import { moveTo, shelfOrder, shelfRows, spineHeight, spineWidth } from '../lib/shelf';
import { shortTitle } from '../lib/titles';
import type { Book } from '../lib/types';

const surname = (author: string | null) => (author ? author.replace(/,.*$/, '').trim().split(' ').pop()! : '');

interface Props {
  books: Book[];
  perBook: Map<string, number>;
  /** Saves a new left-to-right order. */
  onReorder: (ids: string[]) => void;
}

interface Drag {
  id: string;
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  /** Where on the spine it was grabbed. */
  grabX: number;
  grabY: number;
  x: number;
  y: number;
  active: boolean;
  timer: number | null;
}

const LONG_PRESS_MS = 280;

/**
 * One spine per book, thickness by page count, in the order I arrange them. Tap a spine to take
 * the book out; drag it (press and hold on a phone) to put it somewhere else on the shelf.
 */
export function Bookshelf({ books, perBook, onReorder }: Props) {
  const shelfRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  useEffect(() => {
    if (!shelfRef.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(shelfRef.current);
    return () => ro.disconnect();
  }, []);

  const saved = useMemo(() => shelfOrder(books).map((b) => b.id), [books]);
  const byId = useMemo(() => new Map(books.map((b) => [b.id, b])), [books]);
  const [preview, setPreviewState] = useState<string[] | null>(null);
  // Also kept in a ref, so a quick drag-and-drop sees the latest order before React re-renders.
  const previewRef = useRef<string[] | null>(null);
  const setPreview = (p: string[] | null) => {
    previewRef.current = p;
    setPreviewState(p);
  };
  const order = (preview ?? saved).filter((id) => byId.has(id));
  const rows = shelfRows(order, (id) => spineWidth(byId.get(id)!.pageCount), width - 8);

  const [pulling, setPulling] = useState<string | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  // The book just put down stays down (no hover lift) until the pointer leaves it.
  const [settled, setSettled] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const spines = useRef(new Map<string, HTMLButtonElement>());
  const justDragged = useRef(false);

  // Keep the dragged spine under the finger/pointer, wherever its slot is now.
  const place = useCallback(() => {
    const d = drag.current;
    const el = d && spines.current.get(d.id);
    const shelf = shelfRef.current;
    if (!d || !d.active || !el || !shelf) return;
    const box = shelf.getBoundingClientRect();
    el.style.transform = `translate(${d.x - box.left - d.grabX - el.offsetLeft}px, ${d.y - box.top - d.grabY - el.offsetTop}px)`;
  }, []);
  useLayoutEffect(place, [place, preview]);

  // Shrink an author's name that's too long for its spine (11px down to 7px) so it isn't cut off.
  useLayoutEffect(() => {
    for (const el of spines.current.values()) {
      const name = el.querySelector<HTMLElement>('.spine-author');
      if (!name) continue;
      name.style.fontSize = '';
      name.style.letterSpacing = '';
      const room = el.clientWidth - 4;
      if (name.scrollWidth <= room) continue;
      name.style.letterSpacing = '0';
      name.style.fontSize = `${Math.max(7, Math.floor(((11 * room) / name.scrollWidth) * 10) / 10)}px`;
    }
  }, [books, width]);

  // Where the dragged book would go: before the first other spine on the pointer's shelf whose
  // middle is to the right of the pointer.
  const targetIndex = (d: Drag, current: string[]) => {
    const others = current.filter((id) => id !== d.id);
    const rowEls = [...(shelfRef.current?.querySelectorAll<HTMLElement>('.shelf-row') ?? [])];
    let rowEl = rowEls.find((r) => {
      const rect = r.getBoundingClientRect();
      return d.y >= rect.top - 20 && d.y <= rect.bottom + 13;
    });
    if (!rowEl) rowEl = d.y < (rowEls[0]?.getBoundingClientRect().top ?? 0) ? rowEls[0] : rowEls[rowEls.length - 1];
    let lastInRowBefore = -1;
    for (let i = 0; i < others.length; i++) {
      const el = spines.current.get(others[i]);
      if (!el || el.parentElement !== rowEl) continue;
      const r = el.getBoundingClientRect();
      if (d.x < r.left + r.width / 2) return i;
      lastInRowBefore = i;
    }
    if (lastInRowBefore >= 0) return lastInRowBefore + 1;
    // Empty shelf (only the dragged book on it): after everything on the shelves above.
    const rowIndex = rowEls.indexOf(rowEl!);
    return others.filter((id) => {
      const el = spines.current.get(id);
      return el && rowEls.indexOf(el.parentElement as HTMLElement) < rowIndex;
    }).length;
  };

  const activate = (d: Drag) => {
    d.active = true;
    setDragging(d.id);
    setPreview(order);
    navigator.vibrate?.(10);
    place();
  };

  const end = (commit: boolean) => {
    const d = drag.current;
    if (!d) return;
    if (d.timer) clearTimeout(d.timer);
    const el = spines.current.get(d.id);
    if (el && d.active) {
      // Ease from where it was let go down into its slot.
      el.style.transition = 'transform 0.2s ease-out';
      el.style.transform = '';
      el.addEventListener('transitionend', () => (el.style.transition = ''), { once: true });
      setSettled(d.id);
    }
    if (d.active) {
      justDragged.current = true;
      setTimeout(() => (justDragged.current = false), 0);
      const final = previewRef.current;
      if (commit && final && final.join() !== saved.join()) onReorder(final);
    }
    drag.current = null;
    setDragging(null);
    setPreview(null);
  };

  // While a drag is on, stop the page from scrolling under the finger.
  useEffect(() => {
    const stop = (e: TouchEvent) => {
      if (drag.current?.active) e.preventDefault();
    };
    document.addEventListener('touchmove', stop, { passive: false });
    return () => document.removeEventListener('touchmove', stop);
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button !== 0 || drag.current) return;
    const r = e.currentTarget.getBoundingClientRect();
    const touch = e.pointerType !== 'mouse';
    const d: Drag = {
      id,
      pointerId: e.pointerId,
      touch,
      startX: e.clientX,
      startY: e.clientY,
      grabX: e.clientX - r.left,
      grabY: e.clientY - r.top,
      x: e.clientX,
      y: e.clientY,
      active: false,
      timer: null,
    };
    drag.current = d;
    if (touch) d.timer = window.setTimeout(() => drag.current === d && activate(d), LONG_PRESS_MS);
  };

  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.pointerId) return;
    d.x = e.clientX;
    d.y = e.clientY;
    const moved = Math.hypot(d.x - d.startX, d.y - d.startY);
    if (!d.active) {
      if (d.touch) {
        if (moved > 8) end(false); // a scroll, not a press-and-hold
        return;
      }
      if (moved <= 5) return;
      activate(d);
    }
    const current = previewRef.current ?? order;
    const next = moveTo(current, d.id, targetIndex(d, current));
    if (next.join() !== current.join()) setPreview(next);
    else place();
  };

  // Follow the pointer on the whole window: moving the spine in the page drops pointer capture.
  const handlers = useRef({ move: onPointerMove, end });
  handlers.current = { move: onPointerMove, end };
  useEffect(() => {
    const move = (e: PointerEvent) => handlers.current.move(e);
    const up = (e: PointerEvent) => drag.current?.pointerId === e.pointerId && handlers.current.end(true);
    const cancel = (e: PointerEvent) => drag.current?.pointerId === e.pointerId && handlers.current.end(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
    };
  }, []);

  const open = (id: string) => {
    if (justDragged.current) return;
    setSettled(null);
    setPulling(id);
    // Let the spine slide out before opening the book.
    setTimeout(() => navigate(`/shelf/${id}`), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
  };

  if (!books.length) return <p className="empty">No books on the shelf yet.</p>;

  return (
    <div className={dragging ? 'bookshelf arranging' : 'bookshelf'} ref={shelfRef}>
      {rows.map((r, i) => (
        <div className="shelf-row" key={i}>
          {r.map((id) => {
            const b = byId.get(id)!;
            const n = perBook.get(b.id) ?? 0;
            const [main, second] = colorsOf(b);
            const cls = ['spine', pulling === b.id && 'pulling', dragging === b.id && 'dragging', settled === b.id && 'settled'].filter(Boolean).join(' ');
            return (
              <button
                key={b.id}
                ref={(el) => {
                  if (el) spines.current.set(b.id, el);
                  else spines.current.delete(b.id);
                }}
                className={b.coverUrl ? `${cls} has-art` : cls}
                style={{
                  width: spineWidth(b.pageCount),
                  height: spineHeight(b.title),
                  background: main,
                  ['--spine' as string]: main,
                  color: inkOn(main),
                  ['--band' as string]: second,
                }}
                onPointerDown={(e) => onPointerDown(e, b.id)}
                onContextMenu={(e) => e.preventDefault()}
                onPointerLeave={() => settled === b.id && setSettled(null)}
                onClick={() => open(b.id)}
                aria-label={`${b.title} by ${authorLabel(b.author)}, ${n} ${n === 1 ? 'quote' : 'quotes'}`}
              >
                {/* The edge of the real cover, which is what wraps round onto a spine. */}
                {b.coverUrl && <span className="spine-art" style={{ backgroundImage: `url("${b.coverUrl}")` }} />}
                <span className="spine-title">
                  {/* Laid out as ordinary text, then turned on its side, so it reads like a spine everywhere. */}
                  <span className="spine-title-text" style={{ width: spineHeight(b.title) - 56 }}>
                    <span className="spine-words">{shortTitle(b.title)}</span>
                  </span>
                </span>
                <span className="spine-author">{surname(b.author)}</span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
