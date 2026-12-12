import { useState } from "react";
import { Trash2, X } from "lucide-react";
import type { Scene } from "../services/api";

export default function DeleteSceneDialog({ scene, onClose, onDelete }: { scene: Scene; onClose: () => void; onDelete: (id: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function confirmDelete() {
    setBusy(true); setError("");
    try { await onDelete(scene.id); }
    catch (deleteError) { setError(deleteError instanceof Error ? deleteError.message : "Could not delete this scene."); }
    finally { setBusy(false); }
  }
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !busy) onClose(); }}>
    <section className="w-full max-w-[420px] rounded-2xl bg-white p-6 shadow-2xl" role="alertdialog" aria-modal="true" aria-labelledby="delete-scene-title" aria-describedby="delete-scene-description">
      <div className="mb-4 flex items-start justify-between"><div className="grid h-10 w-10 place-items-center rounded-xl bg-red-50 text-red-700"><Trash2 size={18} /></div><button className="grid h-9 w-9 place-items-center rounded-lg text-neutral-600 hover:bg-neutral-100" type="button" onClick={onClose} disabled={busy} aria-label="Close dialog"><X size={18} /></button></div>
      <h2 id="delete-scene-title" className="font-display text-lg font-bold text-black">Delete scene?</h2><p id="delete-scene-description" className="mt-2 text-sm leading-relaxed text-neutral-600">Scene {scene.scene_number}, “{scene.title}”, will be removed from this shoot day.</p>
      {error && <p className="mt-3 text-xs text-red-800" role="alert">{error}</p>}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end"><button className="h-10 rounded-lg border border-neutral-300 px-4 text-xs font-bold text-neutral-700 hover:bg-neutral-50" type="button" onClick={onClose} disabled={busy}>Cancel</button><button className="h-10 rounded-lg bg-red-700 px-4 text-xs font-bold text-white hover:bg-red-800 disabled:opacity-60" type="button" onClick={confirmDelete} disabled={busy}>{busy ? "Deleting…" : "Delete scene"}</button></div>
    </section>
  </div>;
}
