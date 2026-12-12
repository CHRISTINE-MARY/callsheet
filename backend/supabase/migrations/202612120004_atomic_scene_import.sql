-- Keep bulk scene and cast creation in a single database transaction.
create or replace function public.create_scenes_with_cast(p_scenes jsonb)
returns uuid[]
language plpgsql
as $$
declare
  v_scene jsonb;
  v_scene_id uuid;
  v_scene_ids uuid[] := '{}';
begin
  if jsonb_typeof(p_scenes) <> 'array' then
    raise exception 'Scenes must be an array';
  end if;

  for v_scene in select value from jsonb_array_elements(p_scenes)
  loop
    v_scene_id := public.create_scene_with_cast(
      (v_scene ->> 'shoot_day_id')::uuid,
      v_scene ->> 'scene_number',
      v_scene ->> 'title',
      v_scene ->> 'location',
      (v_scene ->> 'start_time')::time,
      (v_scene ->> 'end_time')::time,
      v_scene ->> 'description',
      coalesce(v_scene -> 'cast_entries', '[]'::jsonb)
    );
    v_scene_ids := array_append(v_scene_ids, v_scene_id);
  end loop;

  return v_scene_ids;
end;
$$;

grant execute on function public.create_scenes_with_cast(jsonb) to anon;
