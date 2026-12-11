-- Ideas: quotes I've linked because they say the same thing in different words.
-- A quote can be in several ideas; an idea's name is optional.
create table if not exists public.ideas (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text,
  created_at timestamptz not null default now()
);
create index if not exists ideas_user_id_idx on public.ideas (user_id);
alter table public.ideas enable row level security;

drop policy if exists "Own ideas: read"   on public.ideas;
drop policy if exists "Own ideas: add"    on public.ideas;
drop policy if exists "Own ideas: change" on public.ideas;
drop policy if exists "Own ideas: delete" on public.ideas;
create policy "Own ideas: read"   on public.ideas for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own ideas: add"    on public.ideas for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own ideas: change" on public.ideas for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own ideas: delete" on public.ideas for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.ideas to authenticated;
revoke all on public.ideas from anon;

alter table public.quotes add column if not exists idea_ids uuid[] not null default '{}';
