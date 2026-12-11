// "Marks": passages within a quote that I've highlighted in the app (like a pen on the page).
// Stored as character ranges into quote.text, plus the marked words themselves so a mark can be
// found again if the quote's text changes (e.g. the highlight was extended on the Kindle).

export interface Mark {
  start: number;
  end: number;
  /** The marked words, to re-find the mark if the text changes. */
  text: string;
}

export interface Segment {
  text: string;
  /** Index into the marks array, or -1 for unmarked text. */
  mark: number;
}

const sorted = (marks: Mark[]) => [...marks].sort((a, b) => a.start - b.start);

/** Splits text into marked and unmarked runs, in order. */
export function segments(text: string, marks: Mark[]): Segment[] {
  const out: Segment[] = [];
  let at = 0;
  const valid = sorted(marks)
    .map((m) => ({ m, i: marks.indexOf(m) }))
    .filter(({ m }) => m.start >= 0 && m.end <= text.length && m.start < m.end);
  for (const { m, i } of valid) {
    if (m.start < at) continue; // overlapping marks shouldn't exist; skip defensively
    if (m.start > at) out.push({ text: text.slice(at, m.start), mark: -1 });
    out.push({ text: text.slice(m.start, m.end), mark: i });
    at = m.end;
  }
  if (at < text.length) out.push({ text: text.slice(at), mark: -1 });
  return out;
}

/**
 * Adds a mark for text[start, end), trimmed of surrounding whitespace and punctuation-free edges
 * kept as selected. Overlapping or touching marks are joined into one.
 */
export function addMark(marks: Mark[], text: string, start: number, end: number): Mark[] {
  let s = Math.max(0, Math.min(start, end));
  let e = Math.min(text.length, Math.max(start, end));
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  if (s >= e) return marks;

  const keep: Mark[] = [];
  for (const m of marks) {
    if (m.end < s || m.start > e) keep.push(m);
    else {
      s = Math.min(s, m.start);
      e = Math.max(e, m.end);
    }
  }
  return sorted([...keep, { start: s, end: e, text: text.slice(s, e) }]);
}

/** Trims a selection to its non-whitespace edges; null when nothing is left. */
function trimRange(text: string, start: number, end: number): { s: number; e: number } | null {
  let s = Math.max(0, Math.min(start, end));
  let e = Math.min(text.length, Math.max(start, end));
  while (s < e && /\s/.test(text[s])) s++;
  while (e > s && /\s/.test(text[e - 1])) e--;
  return s < e ? { s, e } : null;
}

/** True when every non-space character of text[start, end) is already marked. */
export function isFullyMarked(marks: Mark[], text: string, start: number, end: number): boolean {
  const r = trimRange(text, start, end);
  if (!r) return false;
  for (let i = r.s; i < r.e; i++) {
    if (/\s/.test(text[i])) continue;
    if (!marks.some((m) => m.start <= i && i < m.end)) return false;
  }
  return true;
}

/** Removes text[start, end) from the marks, splitting a mark when the cut is in its middle. */
export function unmarkRange(marks: Mark[], text: string, start: number, end: number): Mark[] {
  const r = trimRange(text, start, end);
  if (!r) return marks;
  const out: Mark[] = [];
  const keep = (s: number, e: number) => {
    const t = trimRange(text, s, e);
    if (t) out.push({ start: t.s, end: t.e, text: text.slice(t.s, t.e) });
  };
  for (const m of marks) {
    if (m.end <= r.s || m.start >= r.e) {
      out.push(m);
      continue;
    }
    if (m.start < r.s) keep(m.start, r.s);
    if (m.end > r.e) keep(r.e, m.end);
  }
  return sorted(out);
}

/**
 * What the Highlight button does with a selection: if it's all highlighted already, that part
 * is un-highlighted (to shorten or split a highlight); otherwise it's highlighted.
 */
export function toggleMark(marks: Mark[], text: string, start: number, end: number): Mark[] {
  return isFullyMarked(marks, text, start, end) ? unmarkRange(marks, text, start, end) : addMark(marks, text, start, end);
}

export function removeMark(marks: Mark[], index: number): Mark[] {
  return marks.filter((_, i) => i !== index);
}

/**
 * Finds marks again after the quote's text changed. A mark whose words still sit at the same
 * place is kept; otherwise its words are searched for (nearest occurrence wins); if they're gone,
 * the mark is dropped.
 */
export function reanchorMarks(marks: Mark[], newText: string): Mark[] {
  const out: Mark[] = [];
  for (const m of marks) {
    if (newText.slice(m.start, m.end) === m.text) {
      out.push(m);
      continue;
    }
    let best = -1;
    for (let i = newText.indexOf(m.text); i !== -1; i = newText.indexOf(m.text, i + 1)) {
      if (best === -1 || Math.abs(i - m.start) < Math.abs(best - m.start)) best = i;
    }
    if (best !== -1) {
      out.push({ start: best, end: best + m.text.length, text: m.text });
      continue;
    }
    // The same words with different spacing (e.g. a missing space put back).
    const chars = [...m.text.replace(/\s+/g, '')];
    if (!chars.length) continue;
    const loose = new RegExp(chars.map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*'), 'g');
    let found: { start: number; end: number } | null = null;
    for (const r of newText.matchAll(loose)) {
      const at = { start: r.index, end: r.index + r[0].length };
      if (!found || Math.abs(at.start - m.start) < Math.abs(found.start - m.start)) found = at;
    }
    if (found) out.push({ ...found, text: newText.slice(found.start, found.end) });
  }
  // Joining also removes any overlap the move created.
  return out.reduce<Mark[]>((acc, m) => addMark(acc, newText, m.start, m.end), []);
}

/**
 * Character offsets of the current selection within `container`'s text, or null when the
 * selection is empty or not inside it. Offsets count the container's text exactly as stored.
 */
export function selectionOffsets(container: HTMLElement, selection: Selection | null): { start: number; end: number } | null {
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const range = selection.getRangeAt(0);
  if (!container.contains(range.startContainer) || !container.contains(range.endContainer)) return null;
  const before = document.createRange();
  before.selectNodeContents(container);
  before.setEnd(range.startContainer, range.startOffset);
  const start = before.toString().length;
  const end = start + range.toString().length;
  return end > start ? { start, end } : null;
}
