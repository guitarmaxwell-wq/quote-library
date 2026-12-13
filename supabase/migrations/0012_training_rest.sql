-- Training: how long to rest between sets (0 turns the rest timer off).
alter table public.training_settings
  add column if not exists rest_seconds integer not null default 90 check (rest_seconds between 0 and 900);
