create table if not exists public.scene_cast_members (
  id uuid primary key default gen_random_uuid(),
  scene_id uuid not null references public.scenes(id) on delete cascade,
  cast_name text not null check (length(trim(cast_name)) > 0),
  character_name text not null default '',
  call_time time,
  position integer not null default 0 check (position >= 0),
  created_at timestamptz not null default now()
);

alter table public.scenes add column if not exists location text;

create index if not exists scene_cast_members_scene_position_idx
  on public.scene_cast_members (scene_id, position, created_at);

-- Preserve names from scenes created before cast details were introduced.
insert into public.scene_cast_members (scene_id, cast_name, character_name, call_time, position)
select scenes.id, legacy.cast_name, '', null, legacy.position::integer
from public.scenes
cross join lateral unnest(scenes.cast_names) with ordinality as legacy(cast_name, position)
where length(trim(legacy.cast_name)) > 0
  and not exists (
    select 1
    from public.scene_cast_members existing
    where existing.scene_id = scenes.id
      and existing.cast_name = legacy.cast_name
      and existing.character_name = ''
      and existing.call_time is null
  );

-- The child rows are now canonical; keep the legacy array empty going forward.
update public.scenes set cast_names = '{}' where cardinality(cast_names) > 0;

alter table public.scene_cast_members enable row level security;
drop policy if exists "prototype anon scene cast access" on public.scene_cast_members;
create policy "prototype anon scene cast access" on public.scene_cast_members
  for all to anon using (true) with check (true);

drop function if exists public.create_scene_with_cast(uuid, text, text, time, time, text, jsonb);
drop function if exists public.create_scene_with_cast(uuid, text, text, text, time, time, text, jsonb);
create function public.create_scene_with_cast(
  p_shoot_day_id uuid,
  p_scene_number text,
  p_title text,
  p_location text,
  p_start_time time,
  p_end_time time,
  p_description text,
  p_cast_entries jsonb
)
returns uuid
language plpgsql
as $$
declare
  v_scene_id uuid;
begin
  insert into public.scenes (shoot_day_id, scene_number, title, location, start_time, end_time, description, cast_names)
  values (p_shoot_day_id, p_scene_number, p_title, p_location, p_start_time, p_end_time, p_description, '{}')
  returning id into v_scene_id;

  insert into public.scene_cast_members (scene_id, cast_name, character_name, call_time, position)
  select v_scene_id,
         entry.value ->> 'cast_name',
         coalesce(entry.value ->> 'character_name', ''),
         nullif(entry.value ->> 'call_time', '')::time,
         (entry.ordinality - 1)::integer
  from jsonb_array_elements(coalesce(p_cast_entries, '[]'::jsonb)) with ordinality as entry(value, ordinality);

  return v_scene_id;
end;
$$;

drop function if exists public.update_scene_with_cast(uuid, uuid, text, text, time, time, text, jsonb);
drop function if exists public.update_scene_with_cast(uuid, uuid, text, text, text, time, time, text, jsonb);
create function public.update_scene_with_cast(
  p_scene_id uuid,
  p_shoot_day_id uuid,
  p_scene_number text,
  p_title text,
  p_location text,
  p_start_time time,
  p_end_time time,
  p_description text,
  p_cast_entries jsonb
)
returns uuid
language plpgsql
as $$
declare
  v_scene_id uuid;
begin
  update public.scenes
  set shoot_day_id = p_shoot_day_id,
      scene_number = p_scene_number,
      title = p_title,
      location = p_location,
      start_time = p_start_time,
      end_time = p_end_time,
      description = p_description
  where id = p_scene_id
  returning id into v_scene_id;

  if v_scene_id is null then
    return null;
  end if;

  delete from public.scene_cast_members where scene_id = v_scene_id;
  insert into public.scene_cast_members (scene_id, cast_name, character_name, call_time, position)
  select v_scene_id,
         entry.value ->> 'cast_name',
         coalesce(entry.value ->> 'character_name', ''),
         nullif(entry.value ->> 'call_time', '')::time,
         (entry.ordinality - 1)::integer
  from jsonb_array_elements(coalesce(p_cast_entries, '[]'::jsonb)) with ordinality as entry(value, ordinality);

  return v_scene_id;
end;
$$;

grant select, insert, update, delete on public.scene_cast_members to anon;
grant execute on function public.create_scene_with_cast(uuid, text, text, text, time, time, text, jsonb) to anon;
grant execute on function public.update_scene_with_cast(uuid, uuid, text, text, text, time, time, text, jsonb) to anon;
