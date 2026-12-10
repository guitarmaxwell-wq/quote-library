-- Page count (sizes the spine on the shelf) and where I put each book on the shelf.
alter table public.books
  add column if not exists page_count integer,
  add column if not exists pages_checked_at timestamptz,
  add column if not exists shelf_position integer;
