import { format } from "date-fns";
import type { SceneCastEntry } from "../services/api";

function formatCallTime(time: string | null) {
  if (!time) return "—";
  const [hours, minutes] = time.split(":").map(Number);
  const value = new Date(2000, 0, 1, hours, minutes);
  return format(value, "h:mm a");
}

export default function SceneCastTable({ entries }: { entries: SceneCastEntry[] }) {
  if (entries.length === 0) return <p className="mt-2 text-[11px] text-neutral-500">No cast assigned to this scene.</p>;

  return <div className="mt-2 overflow-x-auto">
    <table className="w-full min-w-[360px] border-collapse text-left text-[11px]">
      <thead><tr className="border-b border-neutral-200 text-[9px] font-semibold uppercase tracking-wide text-neutral-500"><th className="py-2 pr-3 font-semibold">Cast Name</th><th className="px-3 py-2 font-semibold">Character</th><th className="py-2 pl-3 text-right font-semibold">Call Time</th></tr></thead>
      <tbody>{entries.map((entry) => <tr key={entry.id} className="border-b border-neutral-100 last:border-0"><td className="py-2 pr-3 font-medium text-neutral-800">{entry.cast_name || "—"}</td><td className="px-3 py-2 text-neutral-600">{entry.character_name || "—"}</td><td className="py-2 pl-3 text-right tabular-nums text-neutral-600">{formatCallTime(entry.call_time)}</td></tr>)}</tbody>
    </table>
  </div>;
}
