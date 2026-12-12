import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { parseSceneList, SceneImportInputError, SceneImportProviderError } from "./sceneImport.js";

const originalFetch = globalThis.fetch;
const originalApiKey = process.env.NVIDIA_API_KEY;
const originalModel = process.env.NVIDIA_MODEL;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.NVIDIA_API_KEY;
  else process.env.NVIDIA_API_KEY = originalApiKey;
  if (originalModel === undefined) delete process.env.NVIDIA_MODEL;
  else process.env.NVIDIA_MODEL = originalModel;
});

function modelResponse(content: string, status = 200): Response {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status, headers: { "Content-Type": "application/json" } });
}

test("extracts a validated scene from fenced model JSON and sends NVIDIA configuration", async () => {
  process.env.NVIDIA_API_KEY = "test-secret";
  process.env.NVIDIA_MODEL = "nvidia/test-nemotron";
  let requestUrl = "";
  let requestInit: RequestInit | undefined;
  globalThis.fetch = (async (url, init) => {
    requestUrl = String(url);
    requestInit = init;
    return modelResponse('```json\n{"scenes":[{"scene_number":"12A","int_ext":"INT","location":"HOUSE","time_of_day":"MORNING","description":"A character wakes.","cast":[{"cast_name":null,"character":"JOHN","call_time":"06:00"}]}]}\n```');
  }) as typeof fetch;

  const result = await parseSceneList("Scene 12A - INT. HOUSE - MORNING\nA character wakes.\nJohn (Call time: 06:00 AM)");
  assert.equal(requestUrl, "https://integrate.api.nvidia.com/v1/chat/completions");
  assert.equal((JSON.parse(String(requestInit?.body)) as { model: string }).model, "nvidia/test-nemotron");
  assert.equal((JSON.parse(String(requestInit?.body)) as { stream: boolean }).stream, false);
  assert.equal((requestInit?.headers as Record<string, string>).Authorization, "Bearer test-secret");
  assert.equal(result[0]?.cast[0]?.call_time, "06:00");
  assert.equal(result[0]?.cast[0]?.cast_name, null);
});

test("splits large input at scene headings and preserves returned order", async () => {
  process.env.NVIDIA_API_KEY = "test-secret";
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return modelResponse(JSON.stringify({ scenes: [{
      scene_number: String(calls), int_ext: null, location: null, time_of_day: null, description: null, cast: [],
    }] }));
  }) as typeof fetch;
  const longDescription = "A long description. ".repeat(320);
  const result = await parseSceneList(`Scene 1 - INT. ROOM\n${longDescription}\n\nScene 2 - EXT. ROAD\n${longDescription}`);
  assert.equal(calls, 2);
  assert.deepEqual(result.map((scene) => scene.scene_number), ["1", "2"]);
  assert.equal(result[0]?.description, null);
});

test("rejects malformed model JSON and invalid normalized call times safely", async () => {
  process.env.NVIDIA_API_KEY = "test-secret";
  globalThis.fetch = (async () => modelResponse('{"scenes":[{"scene_number":"1","int_ext":"INT","location":null,"time_of_day":null,"description":null,"cast":[{"cast_name":null,"character":"JOHN","call_time":"25:00"}]}]}')) as typeof fetch;
  await assert.rejects(parseSceneList("Scene 1"), SceneImportProviderError);
  globalThis.fetch = (async () => modelResponse("Sorry, I cannot parse that.")) as typeof fetch;
  await assert.rejects(parseSceneList("Scene 1"), SceneImportProviderError);
});

test("rejects empty and oversized pasted input without truncating it", async () => {
  await assert.rejects(parseSceneList("  "), SceneImportInputError);
  await assert.rejects(parseSceneList("x".repeat(40_001)), SceneImportInputError);
});
