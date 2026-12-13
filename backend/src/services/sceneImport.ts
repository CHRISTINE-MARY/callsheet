import { z } from "zod";

const callTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable();
const designationSchema = z.enum(["INT", "EXT", "INT/EXT"]).nullable();
export const extractedCastSchema = z.object({
  cast_name: z.string().nullable(),
  character: z.string().nullable(),
  call_time: callTimeSchema,
});
export const extractedSceneSchema = z.object({
  scene_number: z.string().nullable(),
  int_ext: designationSchema,
  location: z.string().nullable(),
  time_of_day: z.string().nullable(),
  description: z.string().nullable(),
  cast: z.array(extractedCastSchema).max(100),
});
export const extractedScenesSchema = z.object({ scenes: z.array(extractedSceneSchema).min(1).max(100) });
export type ExtractedScene = z.infer<typeof extractedSceneSchema>;

const MAX_INPUT_CHARS = 40_000;
const CHUNK_CHARS = 9_000;
const SCENE_START = /^\s*(?:(?:scene\s*(?:#|no\.?\s*)?\d+[\w.-]*\b)|(?:\d+[A-Za-z]?(?:\s*[-.):])\s*(?:(?:INT|EXT)(?:\s*\/\s*(?:INT|EXT))?\b)?))/i;

export class SceneImportInputError extends Error {}
export class SceneImportUnavailableError extends Error {}
export class SceneImportProviderError extends Error {}

function chunkSceneList(text: string): string[] {
  const lines = text.split(/\r?\n/);
  const blocks: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (SCENE_START.test(line) && current.some((part) => part.trim())) {
      blocks.push(current.join("\n").trim());
      current = [];
    }
    current.push(line);
  }
  if (current.some((part) => part.trim())) blocks.push(current.join("\n").trim());
  if (!blocks.length) return [text.trim()];

  if (!lines.some((line) => SCENE_START.test(line))) {
    const paragraphs = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
    if (paragraphs.length > 1) {
      blocks.splice(0, blocks.length, ...paragraphs);
    }
  }

  const chunks: string[] = [];
  let chunk = "";
  for (const block of blocks) {
    if (block.length > CHUNK_CHARS) throw new SceneImportInputError("A scene entry is too long to import. Split it into shorter scene descriptions and try again.");
    if (chunk && chunk.length + block.length + 2 > CHUNK_CHARS) {
      chunks.push(chunk);
      chunk = "";
    }
    chunk = chunk ? chunk + "\n\n" + block : block;
  }
  if (chunk) chunks.push(chunk);
  return chunks;
}

function extractJson(content: string): unknown {
  const clean = content.trim().replace(/^\uFEFF/, "");
  const fenced = clean.match(/^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/i)?.[1];
  const candidate = fenced ?? clean.slice(clean.indexOf("{"), clean.lastIndexOf("}") + 1);
  if (!candidate || candidate === clean && !clean.startsWith("{")) throw new Error("No JSON object returned");
  return JSON.parse(candidate);
}

async function parseChunk(chunk: string, apiKey: string, model: string): Promise<ExtractedScene[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch("https://integrate.api.nvidia.com/v1/chat/completions", {
      method: "POST",
      signal: controller.signal,
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        stream: false,
        messages: [
          {
            role: "system",
            content: "You extract screenplay and production scene lists. Return one JSON object only with shape {scenes:[{scene_number:string|null,int_ext:'INT'|'EXT'|'INT/EXT'|null,location:string|null,time_of_day:string|null,description:string|null,cast:[{cast_name:string|null,character:string|null,call_time:'HH:mm'|null}]}]}. Never invent facts. Preserve every scene in order, preserve scene numbers exactly, keep the description faithful, and use null for unknown values. Only use cast_name if the text explicitly identifies an actor/cast member; character is the role/person in the story. Convert explicit unambiguous call times to 24-hour HH:mm; otherwise use null. Do not add markdown.",
          },
          { role: "user", content: `Extract every scene from this scene list:\n\n${chunk}` },
        ],
      }),
    });
    if (!response.ok) {
  const errorBody = await response.text();
  console.error("NVIDIA API error:", response.status, errorBody);
  throw new SceneImportProviderError();
}
    const body = await response.json() as {
      usage: any; choices?: Array<{ finish_reason?: string | null; message?: { content?: string | null } }> 
};
    console.log("NVIDIA response:", {
  finish_reason: body.choices?.[0]?.finish_reason,
  usage: body.usage,
  content_length: body.choices?.[0]?.message?.content?.length,
});
    const content = body.choices?.[0]?.message?.content;
    if (typeof content !== "string") throw new SceneImportProviderError();
    let extracted: unknown;

try {
  extracted = extractJson(content);
} catch (error) {
  console.error("JSON extraction failed:", error);
  console.error("Raw model response:", content);
  throw new SceneImportProviderError();
}

const parsed = extractedScenesSchema.safeParse(extracted);

if (!parsed.success) {
  console.error("Zod validation failed:", parsed.error.issues);
  console.error("Extracted response:", extracted);
  throw new SceneImportProviderError();
}
    return parsed.data.scenes;
  } catch (error) {
    if (error instanceof SceneImportProviderError || error instanceof SceneImportInputError) throw error;
    throw new SceneImportProviderError();
  } finally {
    clearTimeout(timeout);
  }
}

export async function parseSceneList(input: unknown): Promise<ExtractedScene[]> {
  if (typeof input !== "string" || !input.trim()) throw new SceneImportInputError("Paste a scene list to import.");
  if (input.length > MAX_INPUT_CHARS) throw new SceneImportInputError("This scene list is too long. The limit is 40,000 characters; split it at a scene boundary and import the parts separately.");
  const apiKey = process.env.NVIDIA_API_KEY;
  if (!apiKey) throw new SceneImportUnavailableError();
  const model = process.env.NVIDIA_MODEL || "nvidia/nemotron-3.5-lightning-30b-a3b";
  const chunks = chunkSceneList(input);
  const scenes: ExtractedScene[] = [];
  for (const chunk of chunks) {
    scenes.push(...await parseChunk(chunk, apiKey, model));
    if (scenes.length > 100) throw new SceneImportInputError("Import up to 100 scenes at a time. Split this list at a scene boundary and try again.");
  }
  return scenes;
}
