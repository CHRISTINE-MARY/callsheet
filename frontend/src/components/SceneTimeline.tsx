import { useState } from "react";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
import { format } from "date-fns";
import type { Scene } from "../services/api";
import SceneCastTable from "./SceneCastTable";

function formatTime(time: string) {
  const [hours, minutes] = time.split(":").map(Number);
  const date = new Date();
  date.setHours(hours, minutes, 0, 0);
  return format(date, "h:mm a");
}

function SceneCard({ scene, editor, artistMatch, first, last, onEdit, onDelete }: { scene: Scene; editor: boolean; artistMatch: boolean; first: boolean; last: boolean; onEdit: (scene: Scene) => void; onDelete: (scene: Scene) => void }) {
  const [expanded, setExpanded] = useState(false);
  return <article className="grid min-h-24 grid-cols-[58px_15px_minmax(0,1fr)] gap-2 sm:min-h-[103px] sm:grid-cols-[84px_20px_minmax(0,1fr)] sm:gap-3">
    <div className="flex flex-col items-end pt-[18px] text-[9px] text-neutral-500 sm:text-[10px]"><strong className="text-[11px] text-black sm:text-xs">{formatTime(scene.start_time)}</strong><span className="mt-1">{formatTime(scene.end_time)}</span></div>
    <div className={`relative flex justify-center before:absolute before:inset-y-0 before:w-px before:bg-neutral-300 ${first ? "before:top-5" : ""} ${last ? "before:bottom-[calc(100%-20px)]" : ""}`}><span className="z-10 mt-[19px] h-[9px] w-[9px] rounded-full border-2 border-black bg-[#ffd50d] shadow-[0_0_0_4px_white]" /></div>
    <div className={`mb-[13px] rounded-[9px] border text-black transition-colors hover:border-[#c9b850] ${artistMatch ? "border-[#d6b500] bg-[#fff9dc]" : "border-neutral-200 bg-white"} ${expanded ? "border-[#c9b850]" : ""}`}>
      <button className="w-full p-[13px] text-left sm:p-[15px_17px]" type="button" onClick={() => setExpanded((value) => !value)} aria-expanded={expanded}>
        <div className="flex items-center justify-between"><span className="text-[9px] font-bold tracking-[1px] text-[#725e00]">SCENE {scene.scene_number}</span><span className="flex items-center gap-2">{artistMatch && <span className="rounded-full bg-[#ffd50d] px-2 py-1 text-[8px] font-bold uppercase tracking-wide text-black">Your scene</span>}<span className="text-[9px] text-neutral-500">{expanded ? "Hide details" : "Details"}</span><ChevronDown size={14} className={`text-neutral-500 transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" /></span></div>
        <h3 className="mt-[7px] font-display text-sm font-bold leading-snug tracking-tight sm:text-[15px]">{scene.title}{scene.location && <span className="font-medium"> ({scene.location})</span>}</h3>
        {scene.cast_names.length > 0 && <p className="mt-[7px] text-[10px] text-neutral-600">Cast: {scene.cast_names.join(", ")}</p>}
        {expanded && <div className="mt-[11px] border-t border-neutral-100 pt-[10px]"><p className="text-xs leading-relaxed text-neutral-600">{scene.description || <span className="italic text-neutral-400">No description provided.</span>}</p><section className="mt-3 border-t border-neutral-100 pt-2" aria-label="Cast and character details"><h4 className="text-[9px] font-bold uppercase tracking-wide text-neutral-500">Cast &amp; Character</h4><SceneCastTable entries={scene.cast_entries} /></section></div>}
      </button>
      {editor && <div className="flex justify-end gap-1 px-3 pb-2 sm:px-4"><button className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[10px] font-semibold text-neutral-600 hover:bg-neutral-100 hover:text-black" type="button" onClick={() => onEdit(scene)}><Pencil size={13} /> Edit</button><button className="inline-flex items-center gap-1 rounded-md px-2 py-1.5 text-[10px] font-semibold text-red-700 hover:bg-red-50" type="button" onClick={() => onDelete(scene)}><Trash2 size={13} /> Delete</button></div>}
    </div>
  </article>;
}

export default function SceneTimeline({ scenes, editor, artistName, onEdit, onDelete }: { scenes: Scene[]; editor: boolean; artistName?: string; onEdit: (scene: Scene) => void; onDelete: (scene: Scene) => void }) {
  const normalizeName = (name: string) => name.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const normalizedArtist = artistName ? normalizeName(artistName) : undefined;
  return <div className="flex flex-col">{scenes.map((scene, index) => {
    const artistMatch = Boolean(normalizedArtist && scene.cast_names.some((name) => normalizeName(name) === normalizedArtist));
    return <SceneCard key={scene.id} scene={scene} editor={editor} artistMatch={artistMatch} first={index === 0} last={index === scenes.length - 1} onEdit={onEdit} onDelete={onDelete} />;
  })}</div>;
}
