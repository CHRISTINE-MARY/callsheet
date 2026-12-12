const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

export type UserRole = "editor" | "artist";
export type AppUser = { id: string; name: string; role: UserRole; created_at: string };
export type ShootDay = { id: string; date: string; notes: string | null; created_at: string };
export type SceneCastEntry = {
  id: string;
  scene_id: string;
  cast_name: string | null;
  character_name: string;
  call_time: string | null;
  position: number;
  created_at: string;
};
export type SceneCastInput = Pick<SceneCastEntry, "cast_name" | "character_name" | "call_time">;
export type ExtractedCast = { cast_name: string | null; character: string | null; call_time: string | null };
export type ExtractedScene = {
  scene_number: string | null;
  int_ext: "INT" | "EXT" | "INT/EXT" | null;
  location: string | null;
  time_of_day: string | null;
  description: string | null;
  cast: ExtractedCast[];
};
export type Scene = {
  id: string;
  shoot_day_id: string;
  scene_number: string;
  title: string;
  location: string | null;
  start_time: string;
  end_time: string;
  cast_names: string[];
  cast_entries: SceneCastEntry[];
  description: string | null;
  created_at: string;
  updated_at: string;
};
export type Schedule = { shootDay: ShootDay | null; scenes: Scene[] };
export type SceneInput = Omit<Scene, "id" | "created_at" | "updated_at" | "cast_names" | "cast_entries"> & {
  cast_entries: SceneCastInput[];
};

async function sendRequest(url: string, options?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, options);
  } catch {
    throw new Error("Can’t connect to the Callsheet server. Check your connection and try again.");
  }
}

export async function identifyUser(name: string, role: UserRole): Promise<AppUser> {
  const response = await sendRequest(`${apiBaseUrl}/api/users`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name, role }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Could not save your details (${response.status})`);
  return body as AppUser;
}

export async function getSchedule(date: string): Promise<Schedule> {
  const response = await sendRequest(`${apiBaseUrl}/api/schedule/${date}`);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Schedule request failed (${response.status})`);
  return body as Schedule;
}

export async function createShootDay(date: string, notes: string): Promise<ShootDay> {
  const response = await sendRequest(`${apiBaseUrl}/api/shoot-days`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ date, notes: notes.trim() || undefined }),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Could not create shoot day (${response.status})`);
  return body as ShootDay;
}

async function requestScene(path: string, method: string, data?: SceneInput): Promise<Scene | void> {
  const response = await sendRequest(`${apiBaseUrl}${path}`, {
    method,
    ...(data ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) } : {}),
  });
  if (response.status === 204) return;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Scene request failed (${response.status})`);
  return body as Scene;
}

export async function createScene(data: SceneInput): Promise<Scene> {
  return (await requestScene("/api/scenes", "POST", data)) as Scene;
}

async function requestJson<T>(path: string, data: unknown): Promise<T> {
  const response = await sendRequest(`${apiBaseUrl}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body as T;
}

export async function parseSceneList(text: string): Promise<ExtractedScene[]> {
  const result = await requestJson<{ scenes: ExtractedScene[] }>("/api/scenes/parse", { text });
  return result.scenes;
}

export async function importScenes(scenes: SceneInput[]): Promise<Scene[]> {
  const result = await requestJson<{ scenes: Scene[] }>("/api/scenes/import", { scenes });
  return result.scenes;
}

export async function updateScene(id: string, data: SceneInput): Promise<Scene> {
  return (await requestScene(`/api/scenes/${encodeURIComponent(id)}`, "PUT", data)) as Scene;
}

export async function deleteScene(id: string): Promise<void> {
  await requestScene(`/api/scenes/${encodeURIComponent(id)}`, "DELETE");
}
