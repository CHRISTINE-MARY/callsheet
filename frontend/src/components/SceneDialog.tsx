import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Scene, SceneCastInput, SceneInput } from "../services/api";

type Props = {
  shootDayId: string;
  scene?: Scene | null;
  onClose: () => void;
  onSave: (data: SceneInput) => Promise<void>;
};

const fieldClass = "w-full rounded-lg border border-neutral-300 px-3 py-2.5 text-sm text-black outline-none focus:border-black focus:ring-[3px] focus:ring-[#ffd50d66]";
let castRowCounter = 0;
type CastFormRow = Omit<SceneCastInput, "cast_name"> & { cast_name: string; key: string };
const makeCastRow = (): CastFormRow => ({ key: `cast-row-${++castRowCounter}`, cast_name: "", character_name: "", call_time: "" });

export default function SceneDialog({ shootDayId, scene, onClose, onSave }: Props) {
  const [sceneNumber, setSceneNumber] = useState(scene?.scene_number ?? "");
  const [title, setTitle] = useState(scene?.title ?? "");
  const [location, setLocation] = useState(scene?.location ?? "");
  const [startTime, setStartTime] = useState(scene?.start_time.slice(0, 5) ?? "");
  const [endTime, setEndTime] = useState(scene?.end_time.slice(0, 5) ?? "");
  const [castRows, setCastRows] = useState<CastFormRow[]>(() => (scene?.cast_entries ?? []).map((entry) => ({
    key: entry.id,
    cast_name: entry.cast_name ?? "",
    character_name: entry.character_name,
    call_time: entry.call_time?.slice(0, 5) ?? "",
  })));
  const [description, setDescription] = useState(scene?.description ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape" && !saving) onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!sceneNumber.trim() || !title.trim()) { setError("Enter a scene number and title."); return; }
    if (endTime <= startTime) { setError("End time must be after start time."); return; }
    const incompleteCast = castRows.some((row) => !row.cast_name.trim() && !row.character_name.trim() && row.call_time);
    if (incompleteCast) { setError("Add a cast member or character name, or remove the incomplete cast row."); return; }
    const outsideCast = castRows.filter((row) => row.call_time && (row.call_time < startTime || row.call_time > endTime));
    if (outsideCast.length) window.alert(`Cast call time${outsideCast.length > 1 ? "s are" : " is"} outside this scene's scheduled time (${startTime}–${endTime}). You can still save.`);
    setSaving(true);
    try {
      await onSave({
        shoot_day_id: shootDayId,
        scene_number: sceneNumber.trim(),
        title: title.trim(),
        location: location.trim() || null,
        start_time: startTime,
        end_time: endTime,
        cast_entries: castRows.filter((row) => row.cast_name.trim() || row.character_name.trim()).map(({ cast_name, character_name, call_time }) => ({
          cast_name: cast_name.trim() || null,
          character_name: character_name.trim(),
          call_time: call_time || null,
        })),
        description: description.trim() || null,
      });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save this scene.");
    } finally { setSaving(false); }
  }

  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
    <section className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-[560px] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl sm:p-7" role="dialog" aria-modal="true" aria-labelledby="scene-dialog-title">
      <div className="mb-5 flex items-start justify-between"><div><p className="mb-1 text-[10px] font-bold tracking-[1.6px] text-[#6b5900]">SCENE DETAILS</p><h2 id="scene-dialog-title" className="font-display text-xl font-bold text-black">{scene ? "Edit scene" : "Add a scene"}</h2></div><button className="grid h-9 w-9 place-items-center rounded-lg text-neutral-600 hover:bg-neutral-100" type="button" onClick={onClose} disabled={saving} aria-label="Close dialog"><X size={19} /></button></div>
      <form className="space-y-4" onSubmit={submit}>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2"><label className="block text-xs font-bold text-neutral-700">Scene number<input className={`${fieldClass} mt-1.5 font-normal`} value={sceneNumber} onChange={(event) => setSceneNumber(event.target.value)} maxLength={30} required placeholder="e.g. 12A" /></label><label className="block text-xs font-bold text-neutral-700">Title<input className={`${fieldClass} mt-1.5 font-normal`} value={title} onChange={(event) => setTitle(event.target.value)} maxLength={200} required placeholder="Scene title" /></label></div>
        <div className="grid grid-cols-2 gap-4"><label className="block text-xs font-bold text-neutral-700">Start time<input className={`${fieldClass} mt-1.5 font-normal`} type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} required /></label><label className="block text-xs font-bold text-neutral-700">End time<input className={`${fieldClass} mt-1.5 font-normal`} type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} required /></label></div>
        <label className="block text-xs font-bold text-neutral-700">Location <span className="font-normal text-neutral-500">(optional)</span><input className={fieldClass + " mt-1.5 font-normal"} value={location} onChange={(event) => setLocation(event.target.value)} maxLength={200} placeholder="e.g. Studio A" /></label>
        <section className="border-t border-neutral-200 pt-4" aria-labelledby="cast-details-heading">
          <div className="mb-3"><h3 id="cast-details-heading" className="font-display text-sm font-bold text-neutral-900">Cast &amp; Character</h3><p className="mt-1 text-[11px] text-neutral-500">Add the cast members appearing in this scene.</p></div>
          {castRows.length > 0 && <div className="space-y-3">{castRows.map((row) => <div key={row.key} className="grid grid-cols-1 items-end gap-2 rounded-lg border border-neutral-200 bg-neutral-50/60 p-3 sm:grid-cols-[1.1fr_1.1fr_0.9fr_auto] sm:gap-3 sm:border-0 sm:bg-transparent sm:p-0">
            <label className="block text-[10px] font-semibold text-neutral-600">Cast Name<input className={`${fieldClass} mt-1 text-xs font-normal`} maxLength={120} value={row.cast_name} onChange={(event) => setCastRows((rows) => rows.map((item) => item.key === row.key ? { ...item, cast_name: event.target.value } : item))} placeholder="Actor / person" /></label>
            <label className="block text-[10px] font-semibold text-neutral-600">Character<input className={`${fieldClass} mt-1 text-xs font-normal`} maxLength={120} value={row.character_name} onChange={(event) => setCastRows((rows) => rows.map((item) => item.key === row.key ? { ...item, character_name: event.target.value } : item))} placeholder="Character name" /></label>
            <label className="block text-[10px] font-semibold text-neutral-600">Call Time<input className={`${fieldClass} mt-1 text-xs font-normal`} type="time" value={row.call_time ?? ""} onChange={(event) => setCastRows((rows) => rows.map((item) => item.key === row.key ? { ...item, call_time: event.target.value } : item))} /></label>
            <button className="grid h-9 w-9 place-items-center justify-self-end rounded-lg text-neutral-500 hover:bg-red-50 hover:text-red-700 sm:mb-0.5" type="button" onClick={() => setCastRows((rows) => rows.filter((item) => item.key !== row.key))} aria-label={`Remove ${row.cast_name || "cast"} entry`}><X size={16} /></button>
          </div>)}</div>}
          <button className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-semibold text-neutral-700 hover:border-black hover:text-black" type="button" onClick={() => setCastRows((rows) => [...rows, makeCastRow()])}><span className="text-base leading-none">+</span> Add Cast</button>
        </section>
        <label className="block text-xs font-bold text-neutral-700">Description <span className="font-normal text-neutral-500">(optional)</span><textarea className={`${fieldClass} mt-1.5 font-normal`} value={description} onChange={(event) => setDescription(event.target.value)} rows={4} placeholder="What happens in this scene?" /></label>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p>}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end"><button className="h-10 rounded-lg border border-neutral-300 px-4 text-xs font-bold text-neutral-700 hover:bg-neutral-50" type="button" onClick={onClose} disabled={saving}>Cancel</button><button className="h-10 rounded-lg bg-black px-5 text-xs font-bold text-white hover:bg-[#ffd50d] hover:text-black disabled:opacity-60" type="submit" disabled={saving}>{saving ? "Saving…" : scene ? "Save changes" : "Add scene"}</button></div>
      </form>
    </section>
  </div>;
}
