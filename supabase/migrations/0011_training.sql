-- Training: workouts logged set by set, plus routines, my own exercises, the weekly goal and
-- each week's plan of which parts of the gym to use.
create table if not exists public.workouts (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,                 -- the local date it started
  started_at timestamptz not null,
  ended_at   timestamptz not null,
  name       text not null default '',
  entries    jsonb not null default '[]',   -- [{exerciseId, sets: [{reps, weight, distance, seconds, done}]}]
  notes      text not null default ''
);
create index if not exists workouts_user_day_idx on public.workouts (user_id, day);
alter table public.workouts enable row level security;

drop policy if exists "Own workouts: read"   on public.workouts;
drop policy if exists "Own workouts: add"    on public.workouts;
drop policy if exists "Own workouts: change" on public.workouts;
drop policy if exists "Own workouts: delete" on public.workouts;
create policy "Own workouts: read"   on public.workouts for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own workouts: add"    on public.workouts for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own workouts: change" on public.workouts for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own workouts: delete" on public.workouts for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.workouts to authenticated;
revoke all on public.workouts from anon;

-- One row per person.
create table if not exists public.training_settings (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  unit        text not null default 'lb' check (unit in ('lb', 'kg')),
  weekly_goal integer not null default 3 check (weekly_goal between 0 and 14),
  routines    jsonb not null default '[]',  -- [{id, name, items: [{exerciseId, sets}]}]
  exercises   jsonb not null default '[]',  -- my own exercises: [{id, name, kind, station}]
  plans       jsonb not null default '{}',  -- week start (YYYY-MM-DD) → [station ids]
  updated_at  timestamptz not null default now()
);
alter table public.training_settings enable row level security;

drop policy if exists "Own training settings: read"   on public.training_settings;
drop policy if exists "Own training settings: add"    on public.training_settings;
drop policy if exists "Own training settings: change" on public.training_settings;
create policy "Own training settings: read"   on public.training_settings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own training settings: add"    on public.training_settings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own training settings: change" on public.training_settings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
grant select, insert, update on public.training_settings to authenticated;
revoke all on public.training_settings from anon;
