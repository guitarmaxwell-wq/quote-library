import { useState } from 'react';
import { dayOf } from '../journal/days';
import type { Painting } from './paintings';

export interface Details {
  title: string;
  finishedOn: string | null;
  medium: string;
  widthIn: number | null;
  heightIn: number | null;
}

const numOrNull = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return s.trim() && Number.isFinite(n) && n > 0 ? n : null;
};

/** Title, finished date (or still in progress), medium and size. */
export function DetailsFields({ initial, onChange }: { initial: Details; onChange: (d: Details) => void }) {
  const [title, setTitle] = useState(initial.title);
  const [finished, setFinished] = useState(initial.finishedOn !== null);
  const [day, setDay] = useState(initial.finishedOn ?? dayOf());
  const [medium, setMedium] = useState(initial.medium);
  const [w, setW] = useState(initial.widthIn ? String(initial.widthIn) : '');
  const [h, setH] = useState(initial.heightIn ? String(initial.heightIn) : '');

  const emit = (patch: Partial<{ title: string; finished: boolean; day: string; medium: string; w: string; h: string }>) => {
    const v = { title, finished, day, medium, w, h, ...patch };
    onChange({ title: v.title.trim(), finishedOn: v.finished ? v.day : null, medium: v.medium.trim() || 'Acrylic', widthIn: numOrNull(v.w), heightIn: numOrNull(v.h) });
  };

  return (
    <div className="pfields">
      <label className="field">
        <span>Title</span>
        <input value={title} onChange={(e) => (setTitle(e.target.value), emit({ title: e.target.value }))} />
      </label>
      <div className="pfields-row">
        <label className="toggle-row">
          <input type="checkbox" checked={finished} onChange={(e) => (setFinished(e.target.checked), emit({ finished: e.target.checked }))} />
          <span>Finished</span>
        </label>
        {finished && (
          <input type="date" aria-label="Finished on" value={day} max={dayOf()} onChange={(e) => e.target.value && (setDay(e.target.value), emit({ day: e.target.value }))} />
        )}
      </div>
      <label className="field">
        <span>Medium</span>
        <input value={medium} onChange={(e) => (setMedium(e.target.value), emit({ medium: e.target.value }))} />
      </label>
      <div className="field">
        <span>Size (inches)</span>
        <div className="psize">
          <input inputMode="decimal" aria-label="Width in inches" value={w} onChange={(e) => (setW(e.target.value), emit({ w: e.target.value }))} />
          <span>×</span>
          <input inputMode="decimal" aria-label="Height in inches" value={h} onChange={(e) => (setH(e.target.value), emit({ h: e.target.value }))} />
        </div>
      </div>
    </div>
  );
}

export const detailsOf = (p: Painting): Details => ({ title: p.title, finishedOn: p.finishedOn, medium: p.medium, widthIn: p.widthIn, heightIn: p.heightIn });
