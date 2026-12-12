create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  role text not null check (role in ('editor', 'artist')),
  created_at timestamptz not null default now()
);

create unique index if not exists users_name_lower_unique
  on public.users (lower(name));

create table if not exists public.shoot_days (
  id uuid primary key default gen_random_uuid(),
  date date not null unique,
  notes text,
  created_at timestamptz not null default now()
);

create table if not exists public.scenes (
  id uuid primary key default gen_random_uuid(),
  shoot_day_id uuid not null references public.shoot_days(id) on delete cascade,
  scene_number text not null,
  title text not null,
  start_time time not null,
  end_time time not null,
  cast_names text[] not null default '{}',
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint scenes_positive_duration check (end_time > start_time)
);

create index if not exists scenes_shoot_day_start_time_idx
  on public.scenes (shoot_day_id, start_time);

create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists scenes_set_updated_at on public.scenes;
create trigger scenes_set_updated_at
before update on public.scenes
for each row execute function public.set_updated_at();

-- Prototype access only: the API uses the anon key without user authentication.
-- These policies let the local app work. Replace them with authenticated,
-- role-aware policies before production or before storing sensitive data.
alter table public.users enable row level security;
alter table public.shoot_days enable row level security;
alter table public.scenes enable row level security;

create policy "prototype anon users access" on public.users
  for all to anon using (true) with check (true);
create policy "prototype anon shoot days access" on public.shoot_days
  for all to anon using (true) with check (true);
create policy "prototype anon scenes access" on public.scenes
  for all to anon using (true) with check (true);
