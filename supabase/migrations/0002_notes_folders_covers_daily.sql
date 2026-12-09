-- Quote Library: comment-style notes, translators, book covers, folders, quotation of the day,
-- and a keep-awake ping. Everything here is additive, so older versions of the app keep working.

-- ---------------------------------------------------------------------------
-- Notes: a dated thread per quote. [{ "id", "text", "createdAt", "struck" }]
-- Notes can't be edited; "deleting" one strikes it out (struck = true).
-- ---------------------------------------------------------------------------
alter table public.quotes add column if not exists notes jsonb not null default '[]';

-- Existing personal notes become the first dated note.
update public.quotes
set notes = jsonb_build_array(jsonb_build_object(
      'id', gen_random_uuid()::text,
      'text', personal_note,
      'createdAt', to_char(updated_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
      'struck', false))
where personal_note is not null and btrim(personal_note) <> '' and notes = '[]'::jsonb;

-- ---------------------------------------------------------------------------
-- Books: main author vs translators, and cover art.
-- translators is null until the app has split the old combined author string.
-- ---------------------------------------------------------------------------
alter table public.books add column if not exists translators  text[];
alter table public.books add column if not exists cover_url    text;
alter table public.books add column if not exists cover_colors text[];   -- e.g. {'#7a2e1f','#e9d8b4'}
alter table public.books add column if not exists cover_checked_at timestamptz;  -- last lookup attempt

-- ---------------------------------------------------------------------------
-- Folders: my own manual groupings. A quote can be in several folders.
-- ---------------------------------------------------------------------------
create table if not exists public.folders (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null,
  position   integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists folders_user_id_idx on public.folders (user_id);
alter table public.folders enable row level security;

drop policy if exists "Own folders: read"   on public.folders;
drop policy if exists "Own folders: add"    on public.folders;
drop policy if exists "Own folders: change" on public.folders;
drop policy if exists "Own folders: delete" on public.folders;
create policy "Own folders: read"   on public.folders for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own folders: add"    on public.folders for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own folders: change" on public.folders for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own folders: delete" on public.folders for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.folders to authenticated;
revoke all on public.folders from anon;

alter table public.quotes add column if not exists folder_ids uuid[] not null default '{}';

-- ---------------------------------------------------------------------------
-- Quotation of the day: which quote was shown on which day (same on every device).
-- ---------------------------------------------------------------------------
create table if not exists public.daily_quotes (
  user_id  uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day      date not null,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  primary key (user_id, day)
);
alter table public.daily_quotes enable row level security;

drop policy if exists "Own daily quotes: read"   on public.daily_quotes;
drop policy if exists "Own daily quotes: add"    on public.daily_quotes;
drop policy if exists "Own daily quotes: delete" on public.daily_quotes;
create policy "Own daily quotes: read"   on public.daily_quotes for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own daily quotes: add"    on public.daily_quotes for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own daily quotes: delete" on public.daily_quotes for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, delete on public.daily_quotes to authenticated;
revoke all on public.daily_quotes from anon;

-- ---------------------------------------------------------------------------
-- Keep-awake: a tiny function a scheduled job calls every few days so the free project isn't
-- paused for inactivity. It reads nothing private.
-- ---------------------------------------------------------------------------
create or replace function public.keepalive() returns timestamptz
language sql
security invoker
set search_path = ''
as $$ select now() $$;
revoke all on function public.keepalive() from public;
grant execute on function public.keepalive() to anon, authenticated;
