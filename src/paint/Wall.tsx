import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { navigate } from '../lib/router';
import { moveTo, shelfRows } from '../lib/shelf';
import { usePhoto } from './images';
import { frameOf, hangSize, wallOrder, wallScale, type Painting } from './paintings';

interface Props {
  paintings: Painting[];
  /** Saves a new hanging order. */
  onReorder: (ids: string[]) => void;
}

interface Drag {
  id: string;
  pointerId: number;
  touch: boolean;
  startX: number;
  startY: number;
  grabX: number;
  grabY: number;
  x: number;
  y: number;
  active: boolean;
  timer: number | null;
}

const LONG_PRESS_MS = 280;
const FRAME = 10; // frame width each side, px
const GAP = 14;

/**
 * A salon wall: every painting framed and hung in proportion to its real size, row after row.
 * Tap one to look at it; drag it (press and hold on a phone) to hang it somewhere else.
 */
export function Wall({ paintings, onReorder }: Props) {
  const wallRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(360);
  useEffect(() => {
    if (!wallRef.current) return;
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(wallRef.current);
    return () => ro.disconnect();
  }, []);

  const saved = useMemo(() => wallOrder(paintings).map((p) => p.id), [paintings]);
  const byId = useMemo(() => new Map(paintings.map((p) => [p.id, p])), [paintings]);
  const [preview, setPreviewState] = useState<string[] | null>(null);
  const previewRef = useRef<string[] | null>(null);
  const setPreview = (p: string[] | null) => {
    previewRef.current = p;
    setPreviewState(p);
  };
  const order = (preview ?? saved).filter((id) => byId.has(id));
  const scale = wallScale(width);
  const sizeOf = (id: string) => hangSize(byId.get(id)!, scale);
  const rows = shelfRows(order, (id) => sizeOf(id).w + FRAME * 2, width - 24, GAP);

  const [dragging, setDragging] = useState<string | null>(null);
  const drag = useRef<Drag | null>(null);
  const els = useRef(new Map<string, HTMLButtonElement>());
  const justDragged = useRef(false);

  const place = useCallback(() => {
    const d = drag.current;
    const el = d && els.current.get(d.id);
    const wall = wallRef.current;
    if (!d || !d.active || !el || !wall) return;
    el.style.transform = '';
    const r = el.getBoundingClientRect();
    el.style.transform = `translate(${d.x - d.grabX - r.left}px, ${d.y - d.grabY - r.top}px) scale(1.04)`;
  }, []);
  useLayoutEffect(place, [place, preview]);

  // Where the dragged painting would hang: before the first other painting in the pointer's row
  // whose middle is to the right of the pointer.
  const targetIndex = (d: Drag, current: string[]) => {
    const others = current.filter((id) => id !== d.id);
    const rowEls = [...(wallRef.current?.querySelectorAll<HTMLElement>('.wall-row') ?? [])];
    let rowEl = rowEls.find((r) => {
      const rect = r.getBoundingClientRect();
      return d.y >= rect.top - GAP && d.y <= rect.bottom + GAP;
    });
    if (!rowEl) rowEl = d.y < (rowEls[0]?.getBoundingClientRect().top ?? 0) ? rowEls[0] : rowEls[rowEls.length - 1];
    let lastBefore = -1;
    for (let i = 0; i < others.length; i++) {
      const el = els.current.get(others[i]);
      if (!el || el.parentElement !== rowEl) continue;
      const r = el.getBoundingClientRect();
      if (d.x < r.left + r.width / 2) return i;
      lastBefore = i;
    }
    if (lastBefore >= 0) return lastBefore + 1;
    const rowIndex = rowEls.indexOf(rowEl!);
    return others.filter((id) => {
      const el = els.current.get(id);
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
    const el = els.current.get(d.id);
    if (el && d.active) {
      el.style.transition = 'transform 0.2s ease-out';
      el.style.transform = '';
      el.addEventListener('transitionend', () => (el.style.transition = ''), { once: true });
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
        if (moved > 8) end(false);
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

  return (
    <div className={dragging ? 'wall arranging' : 'wall'} ref={wallRef}>
      {rows.map((r, i) => (
        <div className="wall-row" key={i}>
          {r.map((id) => {
            const p = byId.get(id)!;
            const { w, h } = sizeOf(id);
            return (
              <button
                key={id}
                ref={(el) => {
                  if (el) els.current.set(id, el);
                  else els.current.delete(id);
                }}
                className={`framed frame-${frameOf(id)}${dragging === id ? ' dragging' : ''}`}
                style={{ width: w + FRAME * 2, height: h + FRAME * 2 }}
                onPointerDown={(e) => onPointerDown(e, id)}
                onContextMenu={(e) => e.preventDefault()}
                onClick={() => !justDragged.current && navigate(`/p/${id}`)}
                aria-label={p.title || 'Untitled'}
              >
                <Canvas path={p.thumbPath} />
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}

function Canvas({ path }: { path: string | null }) {
  const url = usePhoto(path);
  return url ? <img className="canvas" src={url} alt="" draggable={false} /> : <span className="canvas blank" />;
}
