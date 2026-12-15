-- Remove the painting app's data: its tables and the photo storage policies.
-- (The "paintings" photo bucket and its files are emptied and deleted from the Storage page.)
drop policy if exists "Own painting photos: read"   on storage.objects;
drop policy if exists "Own painting photos: add"    on storage.objects;
drop policy if exists "Own painting photos: change" on storage.objects;
drop policy if exists "Own painting photos: delete" on storage.objects;
drop table if exists public.paint_steps_done;
drop table if exists public.paintings;
