// Ideas: quotes I've linked because they say the same thing in different words. Linking two
// quotes makes an idea; linking another quote to an idea adds it to the whole group. A quote can
// share different ideas with different quotes.
import { shortTitle } from './titles';
import type { Book, Idea, Library, Quote } from './types';

const now = () => new Date().toISOString();

/** Quotes in an idea, in library order. */
export const quotesInIdea = (quotes: Quote[], ideaId: string) => quotes.filter((q) => q.ideaIds.includes(ideaId));

/**
 * Links `otherId` to `quoteId`. With `ideaId`, adds the other quote to that idea; without, starts
 * a new idea with the two of them. Returns the library unchanged if already linked there.
 */
export function linkQuotes(lib: Library, quoteId: string, otherId: string, ideaId?: string, newId: string = crypto.randomUUID()): Library {
  if (quoteId === otherId) return lib;
  const updatedAt = now();
  if (ideaId) {
    return {
      ...lib,
      quotes: lib.quotes.map((q) => (q.id === otherId && !q.ideaIds.includes(ideaId) ? { ...q, ideaIds: [...q.ideaIds, ideaId], updatedAt } : q)),
    };
  }
  const idea: Idea = { id: newId, name: null, createdAt: updatedAt };
  return {
    ...lib,
    ideas: [...(lib.ideas ?? []), idea],
    quotes: lib.quotes.map((q) => (q.id === quoteId || q.id === otherId ? { ...q, ideaIds: [...q.ideaIds, newId], updatedAt } : q)),
  };
}

/** Takes a quote out of an idea. An idea left with fewer than two quotes goes away. */
export function unlinkQuote(lib: Library, quoteId: string, ideaId: string): Library {
  const updatedAt = now();
  const without = (q: Quote) => ({ ...q, ideaIds: q.ideaIds.filter((x) => x !== ideaId), updatedAt });
  let quotes = lib.quotes.map((q) => (q.id === quoteId && q.ideaIds.includes(ideaId) ? without(q) : q));
  let ideas = lib.ideas ?? [];
  if (quotesInIdea(quotes, ideaId).length < 2) {
    quotes = quotes.map((q) => (q.ideaIds.includes(ideaId) ? without(q) : q));
    ideas = ideas.filter((i) => i.id !== ideaId);
  }
  return { ...lib, ideas, quotes };
}

export function renameIdea(lib: Library, ideaId: string, name: string): Library {
  return { ...lib, ideas: (lib.ideas ?? []).map((i) => (i.id === ideaId ? { ...i, name: name.trim() || null } : i)) };
}

/** What to call an idea: its name, or the titles of its quotes. */
export function ideaLabel(idea: Idea, quotes: Quote[], booksById: Map<string, Book>): string {
  if (idea.name) return idea.name;
  return quotesInIdea(quotes, idea.id)
    .map((q) => q.title || shortTitle(booksById.get(q.bookId)?.title ?? '') || 'Untitled')
    .join(' · ');
}
