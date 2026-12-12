-- AI extraction can identify a character without identifying the actor.
alter table public.scene_cast_members
  alter column cast_name drop not null;
