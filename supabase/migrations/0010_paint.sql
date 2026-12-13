-- Paint: my paintings (photos in private storage) and my progress through the practice trees.
create table if not exists public.paintings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null default '',
  finished_on   date,                       -- null while still in progress
  medium        text not null default 'Acrylic',
  width_in      numeric,                    -- real size, inches
  height_in     numeric,
  image_path    text,                       -- in the "paintings" bucket: <user id>/<painting id>/...
  thumb_path    text,
  image_w       integer,                    -- photo size in pixels, for laying out the wall
  image_h       integer,
  notes         jsonb not null default '[]',
  step_ids      text[] not null default '{}', -- practice-tree steps this painting worked on
  wall_position integer,
  created_at    timestamptz not null default now()
);
create index if not exists paintings_user_id_idx on public.paintings (user_id);
alter table public.paintings enable row level security;

drop policy if exists "Own paintings: read"   on public.paintings;
drop policy if exists "Own paintings: add"    on public.paintings;
drop policy if exists "Own paintings: change" on public.paintings;
drop policy if exists "Own paintings: delete" on public.paintings;
create policy "Own paintings: read"   on public.paintings for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own paintings: add"    on public.paintings for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own paintings: change" on public.paintings for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own paintings: delete" on public.paintings for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.paintings to authenticated;
revoke all on public.paintings from anon;

-- Steps of the practice trees I've marked done (the trees themselves live in the app).
create table if not exists public.paint_steps_done (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  step_id text not null,
  done_on date not null,
  primary key (user_id, step_id)
);
alter table public.paint_steps_done enable row level security;

drop policy if exists "Own steps: read"   on public.paint_steps_done;
drop policy if exists "Own steps: add"    on public.paint_steps_done;
drop policy if exists "Own steps: change" on public.paint_steps_done;
drop policy if exists "Own steps: delete" on public.paint_steps_done;
create policy "Own steps: read"   on public.paint_steps_done for select to authenticated using ((select auth.uid()) = user_id);
create policy "Own steps: add"    on public.paint_steps_done for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Own steps: change" on public.paint_steps_done for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "Own steps: delete" on public.paint_steps_done for delete to authenticated using ((select auth.uid()) = user_id);
grant select, insert, update, delete on public.paint_steps_done to authenticated;
revoke all on public.paint_steps_done from anon;

-- Photos: a private bucket. Each person can only reach files under a folder named with their id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('paintings', 'paintings', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "Own painting photos: read"   on storage.objects;
drop policy if exists "Own painting photos: add"    on storage.objects;
drop policy if exists "Own painting photos: change" on storage.objects;
drop policy if exists "Own painting photos: delete" on storage.objects;
create policy "Own painting photos: read" on storage.objects for select to authenticated
  using (bucket_id = 'paintings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own painting photos: add" on storage.objects for insert to authenticated
  with check (bucket_id = 'paintings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own painting photos: change" on storage.objects for update to authenticated
  using (bucket_id = 'paintings' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Own painting photos: delete" on storage.objects for delete to authenticated
  using (bucket_id = 'paintings' and (storage.foldername(name))[1] = (select auth.uid())::text);
