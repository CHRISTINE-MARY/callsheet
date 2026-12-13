import { useState, type FormEvent } from "react";
import { ArrowLeft, Plus, Sparkles, X } from "lucide-react";
import { importScenes, parseSceneList, type ExtractedScene, type SceneInput } from "../services/api";

type CastRow = { key: string; cast_name: string; character: string; call_time: string };
type PreviewScene = Omit<ExtractedScene, "cast"> & { key: string; title: string; start_time: string; end_time: string; cast: CastRow[] };
type Props = {
  shootDayId: string;
  onClose: () => void;
  onImported: (scenes: Awaited<ReturnType<typeof importScenes>>) => void;
};

let rowId = 0;
const field = "w-full min-w-0 rounded-lg border border-neutral-300 px-3 py-2 text-sm text-black outline-none focus:border-black focus:ring-[3px] focus:ring-[#ffd50d66]";
const castRow = (entry?: ExtractedScene["cast"][number]): CastRow => ({
  key: `import-cast-${++rowId}`,
  cast_name: entry?.cast_name ?? "",
  character: entry?.character ?? "",
  call_time: entry?.call_time ?? "",
});
const newPreview = (scene: ExtractedScene): PreviewScene => ({
  ...scene,
  key: `import-scene-${++rowId}`,
  title: "",
  start_time: "",
  end_time: "",
  cast: scene.cast.map((entry) => castRow(entry)),
});

export default function SceneImportDialog({ shootDayId, onClose, onImported }: Props) {
  const [text, setText] = useState("");
  const [scenes, setScenes] = useState<PreviewScene[]>([]);
  const [step, setStep] = useState<"input" | "preview">("input");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function parse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result = await parseSceneList(text);
      setScenes(result.map(newPreview));
      setStep("preview");
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : "Could not parse this scene list.");
    } finally {
      setBusy(false);
    }
  }

  function updateScene(key: string, update: Partial<PreviewScene>) {
    setScenes((current) => current.map((scene) => scene.key === key ? { ...scene, ...update } : scene));
  }

  function updateCast(sceneKey: string, castKey: string, update: Partial<CastRow>) {
    setScenes((current) => current.map((scene) => scene.key === sceneKey
      ? { ...scene, cast: scene.cast.map((entry) => entry.key === castKey ? { ...entry, ...update } : entry) }
      : scene));
  }

  function canImport() {
    if (!scenes.length) return false;
    const numbers = scenes.map((scene) => scene.scene_number?.trim().toLocaleLowerCase());
    if (numbers.some((number) => !number) || new Set(numbers).size !== numbers.length) return false;
    return scenes.every((scene) =>
      scene.title.trim() &&
      scene.start_time && scene.end_time && scene.end_time > scene.start_time &&
      scene.cast.every((entry) => (!entry.call_time || /^([01]\d|2[0-3]):[0-5]\d$/.test(entry.call_time)) && (!entry.call_time || entry.cast_name.trim() || entry.character.trim())),
    );
  }

  function sceneIssues(scene: PreviewScene) {
    const number = scene.scene_number?.trim().toLocaleLowerCase();
    const occurrences = scenes.filter((entry) => entry.scene_number?.trim().toLocaleLowerCase() === number).length;
    return {
      number: !number ? "Required for saving" : occurrences > 1 ? "Scene number must be unique" : "",
      title: !scene.title.trim() ? "Required for saving" : "",
      start: !scene.start_time ? "Required for saving" : "",
      end: !scene.end_time ? "Required for saving" : scene.end_time <= scene.start_time ? "Must be after start time" : "",
      cast: scene.cast.some((entry) => entry.call_time && !entry.cast_name.trim() && !entry.character.trim()) ? "Add a cast member or character for each call time" : scene.cast.some((entry) => entry.call_time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.call_time)) ? "Enter a valid call time" : "",
    };
  }

  async function confirmImport() {
    if (!canImport()) {
      setError("Give every scene a unique number, title, and valid start and end times.");
      return;
    }
    const outOfSceneCalls = scenes.flatMap((scene, index) => scene.cast
      .filter((entry) => entry.call_time && (entry.call_time < scene.start_time || entry.call_time > scene.end_time))
      .map((entry) => `Item ${index + 1}: ${entry.cast_name || entry.character} (${entry.call_time}; scene ${scene.start_time}–${scene.end_time})`));
    if (outOfSceneCalls.length) window.alert(`These cast call times fall outside their scene times. You can still save:\n\n${outOfSceneCalls.join("\n")}`);
    setError("");
    setBusy(true);
    try {
      const inputs: SceneInput[] = scenes.map((scene) => ({
        shoot_day_id: shootDayId,
        scene_number: scene.scene_number!.trim(),
        title: scene.title.trim(),
        location: scene.location?.trim() || null,
        start_time: scene.start_time,
        end_time: scene.end_time,
        description: scene.description?.trim() || null,
        cast_entries: scene.cast.filter((entry) => entry.cast_name.trim() || entry.character.trim()).map((entry) => ({
          cast_name: entry.cast_name.trim() || null,
          character_name: entry.character.trim(),
          call_time: entry.call_time || null,
        })),
      }));
      const saved = await importScenes(inputs);
      onImported(saved);
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : "Could not import these scenes.");
    } finally {
      setBusy(false);
    }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-3 sm:p-5" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="my-auto max-h-[calc(100dvh-1.5rem)] w-full max-w-[880px] overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:max-h-[calc(100dvh-2.5rem)] sm:p-6" role="dialog" aria-modal="true" aria-labelledby="scene-import-title">
      <header className="mb-4 flex items-start justify-between gap-4">
        <div><p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold tracking-[1.4px] text-[#6b5900]"><Sparkles size={13} /> AI SCENE IMPORT</p><h2 id="scene-import-title" className="font-display text-xl font-bold text-black">{step === "input" ? "Import scenes with AI" : "Review extracted scenes"}</h2></div>
        <button className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-neutral-600 hover:bg-neutral-100" type="button" onClick={onClose} disabled={busy} aria-label="Close importer"><X size={19} /></button>
      </header>
      {step === "input" ? <form onSubmit={parse}>
        <p className="mb-2 text-xs leading-relaxed text-neutral-600">Paste a scene list in any format. Scene details will be extracted for review and won’t be saved until you confirm.</p>
        <textarea className={field + " resize-y"} rows={11} maxLength={40000} value={text} onChange={(event) => setText(event.target.value)} required placeholder={"Scene 1 - INT. HOUSE - MORNING\nJohn wakes up and discovers Mary is missing.\nCharacters:\n- John (Call time: 06:00 AM)\n- Mary (Call time: 06:30 AM)"} />
        <div className="mt-3 rounded-lg bg-neutral-50 p-3 text-[11px] leading-relaxed text-neutral-600"><strong className="text-neutral-800">Example format</strong><br />Scene 1 - INT. HOUSE - MORNING<br />John wakes up and discovers Mary is missing.<br />Characters: John (Call time: 06:00 AM), Mary</div>
        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p>}
        <div className="mt-4 flex justify-end gap-2"><button className="h-10 rounded-lg border border-neutral-300 px-4 text-xs font-bold text-neutral-700 hover:bg-neutral-50" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="h-10 rounded-lg bg-black px-5 text-xs font-bold text-white hover:bg-[#ffd50d] hover:text-black disabled:opacity-60" type="submit" disabled={busy || !text.trim()}>{busy ? "Extracting…" : "Import scenes"}</button></div>
      </form> : <div>
        <div className="mb-3 rounded-lg border border-[#f0df86] bg-[#fffbed] px-3 py-2 text-[11px] text-neutral-700">AI extracted data is only a draft. Review and edit it below. Add each scene’s scheduled start and end time before confirming.</div>
        <div className="space-y-3">{scenes.map((scene, index) => <article key={scene.key} className="rounded-xl border border-neutral-200 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-bold text-neutral-800">Item {index + 1}</h3><button className="rounded-md p-1.5 text-neutral-500 hover:bg-red-50 hover:text-red-700" type="button" onClick={() => setScenes((current) => current.filter((entry) => entry.key !== scene.key))} aria-label={`Remove scene ${index + 1}`}><X size={16} /></button></div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <label className="text-[10px] font-semibold text-neutral-600">Scene number<input className={field + " mt-1"} aria-invalid={Boolean(sceneIssues(scene).number)} value={scene.scene_number ?? ""} maxLength={30} onChange={(event) => updateScene(scene.key, { scene_number: event.target.value || null })} />{sceneIssues(scene).number && <small className="mt-1 block text-red-700">{sceneIssues(scene).number}</small>}</label>
            <label className="col-span-2 text-[10px] font-semibold text-neutral-600 sm:col-span-2">Scene title<input className={field + " mt-1"} aria-invalid={Boolean(sceneIssues(scene).title)} value={scene.title} maxLength={200} onChange={(event) => updateScene(scene.key, { title: event.target.value })} />{sceneIssues(scene).title && <small className="mt-1 block text-red-700">{sceneIssues(scene).title}</small>}</label>
            <label className="text-[10px] font-semibold text-neutral-600">Location<input className={field + " mt-1"} value={scene.location ?? ""} maxLength={200} onChange={(event) => updateScene(scene.key, { location: event.target.value || null })} /></label>

            <label className="text-[10px] font-semibold text-neutral-600">Schedule start<input className={field + " mt-1"} aria-invalid={Boolean(sceneIssues(scene).start)} type="time" value={scene.start_time} onChange={(event) => updateScene(scene.key, { start_time: event.target.value })} required />{sceneIssues(scene).start && <small className="mt-1 block text-red-700">{sceneIssues(scene).start}</small>}</label>
            <label className="text-[10px] font-semibold text-neutral-600">Schedule end<input className={field + " mt-1"} aria-invalid={Boolean(sceneIssues(scene).end)} type="time" value={scene.end_time} onChange={(event) => updateScene(scene.key, { end_time: event.target.value })} required />{sceneIssues(scene).end && <small className="mt-1 block text-red-700">{sceneIssues(scene).end}</small>}</label>
          </div>
          <label className="mt-2 block text-[10px] font-semibold text-neutral-600">Description<textarea className={field + " mt-1 resize-y"} rows={2} value={scene.description ?? ""} onChange={(event) => updateScene(scene.key, { description: event.target.value || null })} /></label>
          <div className="mt-3 border-t border-neutral-100 pt-3">
            <div className="mb-2 flex items-center justify-between"><span className="text-[10px] font-bold text-neutral-700">Cast and characters</span><button className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-semibold text-neutral-700 hover:bg-neutral-100" type="button" onClick={() => updateScene(scene.key, { cast: [...scene.cast, castRow()] })}><Plus size={13} /> Add cast</button></div>
            {scene.cast.map((entry) => <div key={entry.key} className="mb-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_130px_32px]">
              <label className="text-[9px] font-semibold text-neutral-500">Cast member (only if identified)<input className={field + " mt-1"} value={entry.cast_name ?? ""} maxLength={120} onChange={(event) => updateCast(scene.key, entry.key, { cast_name: event.target.value })} /></label>
              <label className="text-[9px] font-semibold text-neutral-500">Character<input className={field + " mt-1"} value={entry.character ?? ""} maxLength={120} onChange={(event) => updateCast(scene.key, entry.key, { character: event.target.value })} /></label>
              <label className="text-[9px] font-semibold text-neutral-500">Call time<input className={field + " mt-1"} type="time" value={entry.call_time} onChange={(event) => updateCast(scene.key, entry.key, { call_time: event.target.value })} /></label>
              <button className="grid h-9 w-9 place-items-center self-end rounded-md text-neutral-500 hover:bg-red-50 hover:text-red-700" type="button" onClick={() => updateScene(scene.key, { cast: scene.cast.filter((item) => item.key !== entry.key) })} aria-label="Remove cast entry"><X size={15} /></button>
            </div>)}
          </div>
          {sceneIssues(scene).cast && <p className="mt-2 text-[10px] text-red-700">{sceneIssues(scene).cast}</p>}
        </article>)}</div>
        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p>}
        <div className="sticky bottom-[-1rem] mt-4 flex flex-col gap-2 bg-white py-2 sm:bottom-[-1.5rem] sm:flex-row sm:items-center sm:justify-between"><button className="inline-flex min-h-10 w-full items-center justify-center gap-1 rounded-lg border border-neutral-300 px-4 text-xs font-bold text-neutral-700 hover:bg-neutral-50" type="button" onClick={() => { setStep("input"); setError(""); }} disabled={busy}><ArrowLeft size={15} /> Back / Edit input</button><div className="grid grid-cols-2 gap-2 sm:flex"><button className="h-10 rounded-lg border border-neutral-300 px-4 text-xs font-bold text-neutral-700 hover:bg-neutral-50" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="h-10 rounded-lg bg-black px-5 text-xs font-bold text-white hover:bg-[#ffd50d] hover:text-black disabled:opacity-50" type="button" onClick={confirmImport} disabled={busy || !canImport()}>{busy ? "Saving…" : "Confirm and import"}</button></div></div>
      </div>}
    </section>
  </div>;
}
