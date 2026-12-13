-- Spirit: meditation sittings, and the intention I say before each one.
create table if not exists public.sittings (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day             date not null,            -- the local date it started
  started_at      timestamptz not null,
  seconds         integer not null check (seconds >= 0),
  planned_minutes integer not null,
  intention       text not null default ''  -- the intention said before this sitting
);
create index if not exists sittings_user_day_idx on public.sittings (user_id, day);
alter table public.sittings enable row level security;

drop policy if exists "Own sittings: read"   on public.sittings;
drop policy if exists "Own sittings: add"    on public.sittings;
drop policy if exists "Own sittings: change" on public.sittings;
drop policy if exists "Own sittings: delete" on public.sittings;
create policy "Own sittings: read"   on public.sittings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own sittings: add"    on public.sittings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own sittings: change" on public.sittings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own sittings: delete" on public.sittings for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.sittings to authenticated;
revoke all on public.sittings from anon;

-- One row per person: the current intention and the last length chosen.
create table if not exists public.spirit_settings (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  intention  text not null default '',
  minutes    integer not null default 10,
  updated_at timestamptz not null default now()
);
alter table public.spirit_settings enable row level security;

drop policy if exists "Own spirit settings: read"   on public.spirit_settings;
drop policy if exists "Own spirit settings: add"    on public.spirit_settings;
drop policy if exists "Own spirit settings: change" on public.spirit_settings;
create policy "Own spirit settings: read"   on public.spirit_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own spirit settings: add"    on public.spirit_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own spirit settings: change" on public.spirit_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.spirit_settings to authenticated;
revoke all on public.spirit_settings from anon;
