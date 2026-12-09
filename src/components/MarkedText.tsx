import { forwardRef } from 'react';
import { segments, type Mark } from '../lib/marks';

interface Props {
  text: string;
  marks: Mark[];
  className?: string;
  /** When given, marks are tappable (used on the quote page to remove one). */
  onMarkClick?: (index: number) => void;
  activeMark?: number | null;
}

/**
 * Quote text with my highlighted passages drawn like a highlighter pen. The rendered text is
 * exactly quote.text, so selection offsets inside it map straight onto the stored string.
 */
export const MarkedText = forwardRef<HTMLQuoteElement, Props>(function MarkedText(
  { text, marks, className, onMarkClick, activeMark },
  ref,
) {
  return (
    <blockquote ref={ref} className={className}>
      {segments(text, marks).map((s, i) =>
        s.mark < 0 ? (
          <span key={i}>{s.text}</span>
        ) : (
          <mark
            key={i}
            className={activeMark === s.mark ? 'hl active' : 'hl'}
            onClick={
              onMarkClick
                ? (e) => {
                    e.stopPropagation();
                    onMarkClick(s.mark);
                  }
                : undefined
            }
          >
            {s.text}
          </mark>
        ),
      )}
    </blockquote>
  );
});
