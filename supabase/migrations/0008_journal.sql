-- The journal: one row per day I wrote, felt or was grateful for something.
-- entries: the day's timestamped writing, as [{id, text, createdAt, struck}] (like quote notes).
-- mood: 1 (awful) to 7 (wonderful), or null when not set.
create table if not exists public.journal_days (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,
  entries    jsonb not null default '[]',
  mood       smallint check (mood between 1 and 7),
  grateful   text not null default '',
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.journal_days enable row level security;

drop policy if exists "Own journal: read"   on public.journal_days;
drop policy if exists "Own journal: add"    on public.journal_days;
drop policy if exists "Own journal: change" on public.journal_days;
drop policy if exists "Own journal: delete" on public.journal_days;
create policy "Own journal: read"   on public.journal_days for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own journal: add"    on public.journal_days for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own journal: change" on public.journal_days for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own journal: delete" on public.journal_days for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.journal_days to authenticated;
revoke all on public.journal_days from anon;
