-- Notes on a book as a whole, and final thoughts (notes with "final": true), stored like a
-- quote's dated notes. Row-level security on books already covers the new column.
alter table public.books add column if not exists notes jsonb not null default '[]'::jsonb;
