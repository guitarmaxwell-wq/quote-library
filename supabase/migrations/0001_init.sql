-- Quote Library: initial schema.
-- Run once in the Supabase SQL editor (or with the Supabase CLI).
--
-- Every row belongs to the signed-in user (user_id defaults to auth.uid()), and row-level
-- security only lets a user see and change their own rows. The app uses only the public
-- "anon"/publishable key; this is what keeps the data private.

-- ---------------------------------------------------------------------------
-- Books
-- ---------------------------------------------------------------------------
create table public.books (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  author      text,                              -- normalized "First Last", several joined with ", "
  hidden      boolean not null default false,    -- left out of the library, browse and search
  source_keys text[] not null default '{}',      -- Kindle title lines (editions) combined into this book
  created_at  timestamptz not null default now(),
  unique nulls not distinct (user_id, title, author)
);
create index books_user_id_idx on public.books (user_id);

-- ---------------------------------------------------------------------------
-- Quotes
-- ---------------------------------------------------------------------------
create table public.quotes (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id         uuid not null references public.books (id) on delete cascade,
  source_key      text not null,                 -- the Kindle edition this quote came from
  text            text not null,
  title           text,
  subjects        text[] not null default '{}',  -- my own tags
  auto_subjects   text[],                        -- on-device theme tags; null until tagged
  embedding       text,                          -- int8 meaning fingerprint, base64
  tag_version     text,                          -- model/theme-list version of the two above
  page            text,                          -- "14", or "xxvi" for front matter
  location_start  integer,
  location_end    integer,
  highlighted_at  timestamptz,
  kindle_note_raw text,
  title_edited    boolean not null default false,
  subjects_edited boolean not null default false,
  favorite        boolean not null default false,
  personal_note   text,
  marks           jsonb not null default '[]',   -- my in-app highlights: [{start, end, text}]
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  -- Full-text search over the quote and its title (books are searched in the app).
  search          tsvector generated always as (
                    to_tsvector('english', coalesce(title, '') || ' ' || text)
                  ) stored
);
create index quotes_user_id_idx on public.quotes (user_id);
create index quotes_book_id_idx on public.quotes (book_id);
create index quotes_search_idx  on public.quotes using gin (search);

-- Keep updated_at current on every change.
create function public.set_updated_at() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
create trigger quotes_set_updated_at
  before update on public.quotes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security: each user sees and changes only their own rows.
-- ---------------------------------------------------------------------------
alter table public.books  enable row level security;
alter table public.quotes enable row level security;

create policy "Own books: read"   on public.books  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own books: add"    on public.books  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own books: change" on public.books  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own books: delete" on public.books  for delete to authenticated using ((select auth.uid()) = user_id);

create policy "Own quotes: read"   on public.quotes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own quotes: add"    on public.quotes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own quotes: change" on public.quotes for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own quotes: delete" on public.quotes for delete to authenticated using ((select auth.uid()) = user_id);

-- The project was created without automatic API access to new tables, so grant it explicitly:
-- signed-in users only (RLS above still limits them to their own rows); nothing for anonymous visitors.
grant select, insert, update, delete on public.books, public.quotes to authenticated;
revoke all on public.books, public.quotes from anon;
