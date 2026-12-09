import { useEffect, useState } from 'react';
import { dayKey, holidayOn, NO_REPEAT_DAYS, pickDailyQuote, type Holiday } from './daily';
import { supabase } from './supabase';
import type { Quote } from './types';

const LOCAL_KEY = 'quote-library:daily';

type Entry = { day: string; quoteId: string };

function readLocal(): Entry[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '[]') as Entry[];
  } catch {
    return [];
  }
}

/**
 * Today's quote. Signed in, the choice is recorded in the account (daily_quotes), so every device
 * shows the same one and the 60-day rule spans devices. Without an account it's kept in this browser.
 */
export function useDailyQuote(quotes: Quote[], cloud: boolean, ready: boolean): { quote: Quote | null; holiday: Holiday | null } {
  const [quoteId, setQuoteId] = useState<string | null>(null);
  const today = dayKey();
  const holiday = holidayOn(new Date());
  const hasQuotes = quotes.length > 0;

  useEffect(() => {
    if (!ready || !hasQuotes) return;
    let cancelled = false;
    void (async () => {
      const ids = new Set(quotes.map((q) => q.id));
      if (cloud && supabase) {
        const since = dayKey(new Date(Date.now() - (NO_REPEAT_DAYS + 5) * 86400000));
        const { data, error } = await supabase.from('daily_quotes').select('day,quote_id').gte('day', since);
        if (error || cancelled) return;
        const history = (data ?? []).map((r: { day: string; quote_id: string }) => ({ day: r.day, quoteId: r.quote_id }));
        const existing = history.find((h) => h.day === today);
        if (existing && ids.has(existing.quoteId)) return setQuoteId(existing.quoteId);
        const pick = pickDailyQuote(quotes, history, today, holiday);
        if (!pick) return;
        // If another device chose first, keep its choice.
        if (existing) await supabase.from('daily_quotes').delete().eq('day', today);
        await supabase.from('daily_quotes').upsert({ day: today, quote_id: pick.id }, { onConflict: 'user_id,day', ignoreDuplicates: true });
        const { data: row } = await supabase.from('daily_quotes').select('quote_id').eq('day', today).maybeSingle();
        if (!cancelled) setQuoteId((row as { quote_id: string } | null)?.quote_id ?? pick.id);
      } else {
        const history = readLocal();
        const existing = history.find((h) => h.day === today);
        if (existing && ids.has(existing.quoteId)) return setQuoteId(existing.quoteId);
        const pick = pickDailyQuote(quotes, history, today, holiday);
        if (!pick) return;
        const kept = history.filter((h) => h.day !== today).slice(-120);
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify([...kept, { day: today, quoteId: pick.id }]));
        } catch {
          /* ignore */
        }
        setQuoteId(pick.id);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Decide once per day per library load, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, hasQuotes, cloud, today]);

  return { quote: quotes.find((q) => q.id === quoteId) ?? null, holiday };
}
