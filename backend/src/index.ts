import "dotenv/config";
import cors from "cors";
import express from "express";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createShootDay, getShootDayByDate } from "./services/shootDays.js";
import { createScene, createScenes, deleteScene, listScenesForShootDay, SceneShootDayNotFoundError, SceneTimeConflictError, updateScene, type SceneCastInput, type SceneInput } from "./services/scenes.js";
import { parseSceneList, SceneImportInputError, SceneImportProviderError, SceneImportUnavailableError } from "./services/sceneImport.js";
import { findOrCreateUser } from "./services/users.js";
import type { UserRole } from "./types/database.js";

const app = express();
const port = Number(process.env.PORT ?? 3001);
const isValidCalendarDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

if (process.env.FRONTEND_ORIGIN) app.use(cors({ origin: process.env.FRONTEND_ORIGIN }));
app.use(express.json());

app.get("/api/health", (_request, response) => {
  response.json({ status: "ok" });
});

app.post("/api/users", async (request, response, next) => {
  try {
    const { name, role } = request.body as { name?: string; role?: UserRole };
    const normalizedName = name?.trim();
    if (!normalizedName || normalizedName.length > 100) {
      response.status(400).json({ error: "Enter a name up to 100 characters" });
      return;
    }
    if (role !== "editor" && role !== "artist") {
      response.status(400).json({ error: "Choose Editor or Artist" });
      return;
    }
    response.status(200).json(await findOrCreateUser(normalizedName, role));
  } catch (error) {
    next(error);
  }
});

app.get("/api/schedule/:date", async (request, response, next) => {
  try {
    const date = request.params.date;
    if (!isValidCalendarDate(date)) {
      response.status(400).json({ error: "Date must use YYYY-MM-DD format" });
      return;
    }
    const shootDay = await getShootDayByDate(date);
    const scenes = shootDay ? await listScenesForShootDay(shootDay.id) : [];
    response.json({ shootDay, scenes });
  } catch (error) {
    next(error);
  }
});

app.post("/api/shoot-days", async (request, response, next) => {
  try {
    const { date, notes } = request.body as { date?: string; notes?: string };
    if (!date || !isValidCalendarDate(date)) {
      response.status(400).json({ error: "A date in YYYY-MM-DD format is required" });
      return;
    }
    if (notes !== undefined && (typeof notes !== "string" || notes.length > 1000)) {
      response.status(400).json({ error: "Day notes must be 1,000 characters or fewer" });
      return;
    }
    response.status(201).json(await createShootDay(date, notes));
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
      response.status(409).json({ error: "A shoot day already exists for this date." });
      return;
    }
    next(error);
  }
});

app.post("/api/scenes/parse", async (request, response) => {
  try {
    const text = (request.body as { text?: unknown } | undefined)?.text;
    response.json({ scenes: await parseSceneList(text) });
  } catch (error) {
    if (error instanceof SceneImportInputError) { response.status(400).json({ error: error.message }); return; }
    if (error instanceof SceneImportUnavailableError) { response.status(503).json({ error: "AI scene import is not configured on this server." }); return; }
    if (error instanceof SceneImportProviderError) { response.status(502).json({ error: "The AI service could not parse this scene list. Try again or edit the list and retry." }); return; }
    response.status(502).json({ error: "Could not parse this scene list." });
  }
});

type SceneRequestBody = Partial<SceneInput> & { cast_names?: unknown };

function castEntriesFromBody(body: SceneRequestBody): SceneCastInput[] {
  if (Array.isArray(body.cast_entries)) return body.cast_entries;
  if (Array.isArray(body.cast_names)) {
    return body.cast_names.filter((name): name is string => typeof name === "string").map((cast_name) => ({ cast_name, character_name: "", call_time: null }));
  }
  return [];
}

function validateSceneBody(body: SceneRequestBody): string | null {
  if (!body.shoot_day_id || typeof body.shoot_day_id !== "string") return "A shoot day is required";
  if (typeof body.scene_number !== "string" || !body.scene_number.trim() || body.scene_number.trim().length > 30) return "Enter a scene number up to 30 characters";
  if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 200) return "Enter a scene title up to 200 characters";
  const timePattern = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;
  if (!body.start_time || !timePattern.test(body.start_time) || !body.end_time || !timePattern.test(body.end_time)) return "Enter valid start and end times";
  if (body.end_time <= body.start_time) return "End time must be after start time";
  if (body.cast_names !== undefined && (!Array.isArray(body.cast_names) || body.cast_names.some((name) => typeof name !== "string"))) return "Cast names must be a list of names";
  if (body.cast_entries !== undefined && !Array.isArray(body.cast_entries)) return "Cast entries must be a list";
  for (const entry of castEntriesFromBody(body)) {
    if (!entry || (entry.cast_name !== null && (typeof entry.cast_name !== "string" || entry.cast_name.trim().length > 120)) || (typeof entry.character_name !== "string" || entry.character_name.length > 120)) return "Cast and character names must be 120 characters or fewer";
    if (!entry.cast_name?.trim() && !entry.character_name.trim()) return "Each cast entry needs a cast member or character name";
    if (entry.call_time !== null && entry.call_time !== "" && (typeof entry.call_time !== "string" || !/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(entry.call_time))) return "Enter a valid cast call time";
  }
  if (body.description !== undefined && body.description !== null && typeof body.description !== "string") return "Description must be text";
  if (body.location !== undefined && body.location !== null && typeof body.location !== "string") return "Location must be text";
  if (typeof body.location === "string" && body.location.length > 200) return "Location must be 200 characters or fewer";
  return null;
}

function normalizeSceneBody(body: SceneRequestBody): SceneInput {
  return {
    shoot_day_id: body.shoot_day_id!,
    scene_number: body.scene_number!.trim(),
    title: body.title!.trim(),
    location: typeof body.location === "string" ? body.location.trim() || null : null,
    start_time: body.start_time!,
    end_time: body.end_time!,
    cast_entries: castEntriesFromBody(body).map((entry) => ({
      cast_name: entry.cast_name?.trim() || null,
      character_name: entry.character_name.trim(),
      call_time: entry.call_time || null,
    })),
    description: typeof body.description === "string" ? body.description.trim() || null : null,
  };
}

app.post("/api/scenes", async (request, response, next) => {
  try {
    const body = request.body as SceneRequestBody;
    const validationError = validateSceneBody(body);
    if (validationError) { response.status(400).json({ error: validationError }); return; }
    response.status(201).json(await createScene(normalizeSceneBody(body)));
  } catch (error) { next(error); }
});

app.post("/api/scenes/import", async (request, response, next) => {
  try {
    const body = request.body as { scenes?: unknown };
    if (!Array.isArray(body.scenes) || body.scenes.length < 1 || body.scenes.length > 100) {
      response.status(400).json({ error: "Import between 1 and 100 scenes at a time." });
      return;
    }
    const scenes: SceneInput[] = [];
    for (const value of body.scenes) {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        response.status(400).json({ error: "Each imported scene must be an object." });
        return;
      }
      const candidate = value as SceneRequestBody;
      const validationError = validateSceneBody(candidate);
      if (validationError) { response.status(400).json({ error: validationError }); return; }
      scenes.push(normalizeSceneBody(candidate));
    }
    const shootDayIds = new Set(scenes.map((scene) => scene.shoot_day_id));
    if (shootDayIds.size !== 1) { response.status(400).json({ error: "All imported scenes must belong to the same shoot day." }); return; }
    response.status(201).json({ scenes: await createScenes(scenes) });
  } catch (error) {
    if (error instanceof SceneTimeConflictError) { response.status(409).json({ error: error.message }); return; }
    if (error instanceof SceneShootDayNotFoundError) { response.status(404).json({ error: error.message }); return; }
    if (error instanceof Error && error.message.includes("Scene number")) { response.status(409).json({ error: error.message }); return; }
    if (error instanceof Error && error.message.includes("scene numbers already exist")) { response.status(409).json({ error: error.message }); return; }
    next(error);
  }
});

app.put("/api/scenes/:id", async (request, response, next) => {
  try {
    const body = request.body as SceneRequestBody;
    const validationError = validateSceneBody(body);
    if (validationError) { response.status(400).json({ error: validationError }); return; }
    const scene = await updateScene(request.params.id, normalizeSceneBody(body));
    if (!scene) { response.status(404).json({ error: "Scene not found" }); return; }
    response.json(scene);
  } catch (error) { next(error); }
});

app.delete("/api/scenes/:id", async (request, response, next) => {
  try {
    if (!await deleteScene(request.params.id)) { response.status(404).json({ error: "Scene not found" }); return; }
    response.status(204).end();
  } catch (error) { next(error); }
});

app.use("/api", (_request, response) => {
  response.status(404).json({ error: "API route not found" });
});

const frontendDist = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../frontend/dist");
if (existsSync(frontendDist)) {
  app.use(express.static(frontendDist, { index: false }));
  app.get("*", (_request, response, next) => {
    response.sendFile(resolve(frontendDist, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}

app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
  if (error instanceof SceneTimeConflictError) {
    response.status(409).json({ error: error.message });
    return;
  }
  if (error instanceof SceneShootDayNotFoundError) {
    response.status(404).json({ error: error.message });
    return;
  }
  console.error(error);
  response.status(500).json({ error: "Backend request failed" });
});

app.listen(port, () => {
  console.log(`Backend listening on http://localhost:${port}`);
});
