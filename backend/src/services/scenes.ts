import { supabase } from "../lib/supabase.js";
import type { Scene, SceneCastMember } from "../types/database.js";

export type SceneCastInput = {
  cast_name: string | null;
  character_name: string;
  call_time: string | null;
};

export type SceneInput = {
  shoot_day_id: string;
  scene_number: string;
  title: string;
  location: string | null;
  start_time: string;
  end_time: string;
  cast_entries: SceneCastInput[];
  description: string | null;
};

export type SceneWithCast = Scene & { cast_names: string[]; cast_entries: SceneCastMember[] };

export class SceneTimeConflictError extends Error {
  constructor() {
    super("This scene overlaps another scene on the selected shoot day.");
    this.name = "SceneTimeConflictError";
  }
}

export class SceneShootDayNotFoundError extends Error {
  constructor() {
    super("This shoot day no longer exists. Refresh the schedule and try again.");
    this.name = "SceneShootDayNotFoundError";
  }
}

async function ensureShootDayExists(shootDayId: string) {
  const { data, error } = await supabase.from("shoot_days").select("id").eq("id", shootDayId).maybeSingle();
  if (error) throw error;
  if (!data) throw new SceneShootDayNotFoundError();
}

async function ensureNoOverlap(input: SceneInput, excludedId?: string) {
  let query = supabase
    .from("scenes")
    .select("id")
    .eq("shoot_day_id", input.shoot_day_id)
    .lt("start_time", input.end_time)
    .gt("end_time", input.start_time);
  if (excludedId) query = query.neq("id", excludedId);
  const { data, error } = await query.limit(1);
  if (error) throw error;
  if (data.length > 0) throw new SceneTimeConflictError();
}

async function getSceneWithCast(sceneId: string): Promise<SceneWithCast | null> {
  const [{ data: scene, error: sceneError }, { data: castEntries, error: castError }] = await Promise.all([
    supabase.from("scenes").select("*").eq("id", sceneId).maybeSingle(),
    supabase.from("scene_cast_members").select("*").eq("scene_id", sceneId).order("position").order("created_at"),
  ]);
  if (sceneError) throw sceneError;
  if (castError) throw castError;
  if (!scene) return null;
  const cast = castEntries as SceneCastMember[];
  const castNames = cast.map((entry) => entry.cast_name).filter((name): name is string => Boolean(name));
  return { ...scene, cast_entries: cast, cast_names: castNames.length ? castNames : scene.cast_names };
}

export async function listScenesForShootDay(shootDayId: string): Promise<SceneWithCast[]> {
  const { data: scenes, error } = await supabase
    .from("scenes")
    .select("*")
    .eq("shoot_day_id", shootDayId)
    .order("start_time");
  if (error) throw error;
  if (!scenes.length) return [];

  const { data: castEntries, error: castError } = await supabase
    .from("scene_cast_members")
    .select("*")
    .in("scene_id", scenes.map((scene) => scene.id))
    .order("position")
    .order("created_at");
  if (castError) throw castError;
  const castByScene = new Map<string, SceneCastMember[]>();
  for (const entry of castEntries as SceneCastMember[]) {
    const entries = castByScene.get(entry.scene_id) ?? [];
    entries.push(entry);
    castByScene.set(entry.scene_id, entries);
  }
  return scenes.map((scene) => {
    const cast = castByScene.get(scene.id) ?? [];
    const castNames = cast.map((entry) => entry.cast_name).filter((name): name is string => Boolean(name));
    return { ...scene, cast_entries: cast, cast_names: castNames.length ? castNames : scene.cast_names };
  });
}

export async function createScene(input: SceneInput): Promise<SceneWithCast> {
  await ensureShootDayExists(input.shoot_day_id);
  await ensureNoOverlap(input);
  const { data: sceneId, error } = await supabase.rpc("create_scene_with_cast", {
    p_shoot_day_id: input.shoot_day_id,
    p_scene_number: input.scene_number,
    p_title: input.title,
    p_location: input.location,
    p_start_time: input.start_time,
    p_end_time: input.end_time,
    p_description: input.description,
    p_cast_entries: input.cast_entries,
  });
  if (error) throw error;
  const scene = await getSceneWithCast(sceneId);
  if (!scene) throw new Error("Scene was saved but could not be loaded.");
  return scene;
}

export async function createScenes(input: SceneInput[]): Promise<SceneWithCast[]> {
  const sceneNumbers = input.map((scene) => scene.scene_number.trim().toLocaleLowerCase());
  if (new Set(sceneNumbers).size !== sceneNumbers.length) {
    throw new Error("Scene numbers must be unique within the import.");
  }
  if (input.length) {
    await ensureShootDayExists(input[0].shoot_day_id);
    const { data: existing, error } = await supabase.from("scenes").select("scene_number").eq("shoot_day_id", input[0].shoot_day_id);
    if (error) throw error;
    const existingNumbers = new Set(existing.map((scene) => scene.scene_number.trim().toLocaleLowerCase()));
    if (sceneNumbers.some((number) => existingNumbers.has(number))) {
      throw new Error("One or more scene numbers already exist for this shoot day.");
    }
    for (const scene of input) await ensureNoOverlap(scene);
    for (let index = 0; index < input.length; index += 1) {
      for (let otherIndex = index + 1; otherIndex < input.length; otherIndex += 1) {
        const scene = input[index];
        const other = input[otherIndex];
        if (scene.start_time < other.end_time && scene.end_time > other.start_time) {
          throw new SceneTimeConflictError();
        }
      }
    }
  }

  const { data: sceneIds, error } = await supabase.rpc("create_scenes_with_cast", { p_scenes: input });
  if (error) throw error;
  const created = await Promise.all((sceneIds ?? []).map((sceneId) => getSceneWithCast(sceneId)));
  if (created.some((scene) => !scene)) throw new Error("Imported scenes were saved but could not be loaded.");
  return created as SceneWithCast[];
}

export async function updateScene(id: string, input: SceneInput): Promise<SceneWithCast | null> {
  await ensureShootDayExists(input.shoot_day_id);
  await ensureNoOverlap(input, id);
  const { data: sceneId, error } = await supabase.rpc("update_scene_with_cast", {
    p_scene_id: id,
    p_shoot_day_id: input.shoot_day_id,
    p_scene_number: input.scene_number,
    p_title: input.title,
    p_location: input.location,
    p_start_time: input.start_time,
    p_end_time: input.end_time,
    p_description: input.description,
    p_cast_entries: input.cast_entries,
  });
  if (error) throw error;
  return sceneId ? getSceneWithCast(sceneId) : null;
}

export async function deleteScene(id: string): Promise<boolean> {
  const { data, error } = await supabase.from("scenes").delete().eq("id", id).select("id").maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
