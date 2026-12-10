-- Quotes I removed: kept (so a later import recognises them and doesn't add them back) but left
-- out of the library. Row-level security on quotes covers the new column.
alter table public.quotes add column if not exists removed boolean not null default false;
