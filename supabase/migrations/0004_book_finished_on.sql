-- The days I finished a book (several for rereads). Row-level security on books covers it.
alter table public.books add column if not exists finished_on date[] not null default '{}';
