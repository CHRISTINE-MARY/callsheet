import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type UIEvent } from "react";
import { addDays, format, isSameDay, parseISO, startOfDay, subDays } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus, Printer, RotateCw, Sparkles, X } from "lucide-react";
import { createScene, createShootDay, deleteScene, getSchedule, updateScene, type AppUser, type Scene, type SceneInput, type Schedule } from "../../services/api";
import DeleteSceneDialog from "../../components/DeleteSceneDialog";
import SceneDialog from "../../components/SceneDialog";
import SceneImportDialog from "../../components/SceneImportDialog";
import SceneTimeline from "../../components/SceneTimeline";

const DAY_FORMAT = "yyyy-MM-dd";

export default function SchedulePage({ user }: { user: AppUser }) {
  const [selectedDate, setSelectedDate] = useState(() => startOfDay(new Date()));
  const [schedule, setSchedule] = useState<Schedule | null>(null);
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [scheduleError, setScheduleError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [showSetup, setShowSetup] = useState(false);
  const [notes, setNotes] = useState("");
  const [savingShootDay, setSavingShootDay] = useState(false);
  const [setupError, setSetupError] = useState("");
  const [sceneDialogOpen, setSceneDialogOpen] = useState(false);
  const [sceneImportOpen, setSceneImportOpen] = useState(false);
  const [editingScene, setEditingScene] = useState<Scene | null>(null);
  const [deletingScene, setDeletingScene] = useState<Scene | null>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const dateStripRef = useRef<HTMLDivElement>(null);
  const selectedDateButtonRef = useRef<HTMLButtonElement>(null);
  const recenterSelectedDateRef = useRef(true);
  const prependDatesRef = useRef(false);
  const previousStripWidthRef = useRef(0);
  const [dateRange, setDateRange] = useState(() => ({ start: subDays(startOfDay(new Date()), 14), count: 29 }));
  const selectedKey = format(selectedDate, DAY_FORMAT);
  const dateItems = useMemo(() => Array.from({ length: dateRange.count }, (_, index) => addDays(dateRange.start, index)), [dateRange]);

  useLayoutEffect(() => {
    if (!recenterSelectedDateRef.current) return;
    const strip = dateStripRef.current;
    const button = selectedDateButtonRef.current;
    if (!strip || !button) return;
    const stripBounds = strip.getBoundingClientRect();
    const buttonBounds = button.getBoundingClientRect();
    const buttonCenter = buttonBounds.left - stripBounds.left + strip.scrollLeft + buttonBounds.width / 2;
    strip.scrollLeft = buttonCenter - strip.clientWidth / 2;
    recenterSelectedDateRef.current = false;
  }, [selectedDate, dateRange]);

  useLayoutEffect(() => {
    if (!prependDatesRef.current) return;
    const strip = dateStripRef.current;
    if (strip) strip.scrollLeft += strip.scrollWidth - previousStripWidthRef.current;
    prependDatesRef.current = false;
  }, [dateRange]);

  function extendDateStrip(event: UIEvent<HTMLDivElement>) {
    const strip = event.currentTarget;
    if (strip.scrollLeft < 120) {
      prependDatesRef.current = true;
      previousStripWidthRef.current = strip.scrollWidth;
      setDateRange((range) => ({ start: subDays(range.start, 30), count: range.count + 30 }));
    } else if (strip.scrollWidth - strip.clientWidth - strip.scrollLeft < 120) {
      setDateRange((range) => ({ ...range, count: range.count + 30 }));
    }
  }

  function stepDate(amount: number) {
    const next = addDays(selectedDate, amount);
    const last = addDays(dateRange.start, dateRange.count - 1);
    setSelectedDate(next);
    if (next < dateRange.start) setDateRange((range) => ({ start: subDays(range.start, 30), count: range.count + 30 }));
    else if (next > last) setDateRange((range) => ({ ...range, count: range.count + 30 }));
  }

  function chooseDate(date: Date) {
    recenterSelectedDateRef.current = true;
    setSelectedDate(date);
    setDateRange({ start: subDays(date, 14), count: 29 });
  }

  useEffect(() => {
    let active = true; setLoadingSchedule(true); setScheduleError("");
    getSchedule(selectedKey).then((result) => { if (active) setSchedule(result); })
      .catch((requestError: unknown) => { if (active) setScheduleError(requestError instanceof Error ? requestError.message : "Could not load this schedule."); })
      .finally(() => { if (active) setLoadingSchedule(false); });
    return () => { active = false; };
  }, [selectedKey, reloadKey]);

  async function handleCreateShootDay(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSetupError(""); setSavingShootDay(true);
    try { const shootDay = await createShootDay(selectedKey, notes); setSchedule({ shootDay, scenes: [] }); setShowSetup(false); setNotes(""); }
    catch (requestError) { setSetupError(requestError instanceof Error ? requestError.message : "Could not create this shoot day."); }
    finally { setSavingShootDay(false); }
  }

  async function saveScene(data: SceneInput) {
    const savedScene = editingScene ? await updateScene(editingScene.id, data) : await createScene(data);
    setSchedule((current) => current ? {
      ...current,
      scenes: [...current.scenes.filter((scene) => scene.id !== savedScene.id), savedScene].sort((a, b) => a.start_time.localeCompare(b.start_time)),
    } : current);
    setSceneDialogOpen(false); setEditingScene(null);
  }

  async function removeScene(id: string) {
    await deleteScene(id);
    setSchedule((current) => current ? { ...current, scenes: current.scenes.filter((scene) => scene.id !== id) } : current);
    setDeletingScene(null);
  }

  function openAddScene() { setEditingScene(null); setSceneDialogOpen(true); }
  function openEditScene(scene: Scene) { setEditingScene(scene); setSceneDialogOpen(true); }
  function handleImportedScenes(imported: Scene[]) {
    setSchedule((current) => current ? {
      ...current,
      scenes: [...current.scenes, ...imported].sort((a, b) => a.start_time.localeCompare(b.start_time)),
    } : current);
    setSceneImportOpen(false);
  }

  function downloadScheduleCsv() {
    if (!schedule?.shootDay) return;
    const columns = ["Scene", "Title", "Start Time", "End Time", "Location", "Cast / Character / Call Time", "Description"];
    const escapeCell = (value: string) => {
      const safeValue = /^[\s]*[=+\-@]/.test(value) ? `'${value}` : value;
      return `"${safeValue.replace(/"/g, '""')}"`;
    };
    const rows = schedule.scenes.map((scene) => [
      scene.scene_number,
      scene.title,
      scene.start_time,
      scene.end_time,
      scene.location ?? "",
      scene.cast_entries.map((entry) => [entry.cast_name, entry.character_name, entry.call_time].filter(Boolean).join(" / ")).join("; "),
      scene.description ?? "",
    ]);
    const csv = [columns, ...rows].map((row) => row.map(escapeCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `callsheet-${selectedKey}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return <section className="mx-auto w-full max-w-[760px] flex-1 py-[38px] sm:py-[54px]" aria-label="Production schedule">
    <div className="grid w-full grid-cols-[30px_minmax(0,1fr)_30px] items-center gap-1 rounded-xl border border-neutral-200 bg-white px-[5px] py-2 shadow-none sm:grid-cols-[38px_minmax(0,1fr)_38px] sm:gap-2 sm:px-3 sm:py-[11px]">
      <button className="grid h-8 w-[29px] place-items-center rounded-lg bg-transparent text-neutral-700 hover:bg-neutral-100 sm:h-[34px] sm:w-[34px]" type="button" onClick={() => stepDate(-1)} aria-label="Previous day"><ChevronLeft size={19} /></button>
      <div ref={dateStripRef} onScroll={extendDateStrip} className="scrollbar-hidden flex min-w-0 justify-start gap-1 overflow-x-auto overscroll-x-contain sm:gap-[5px]" aria-label="Choose a schedule date">
        {dateItems.map((date) => { const active = isSameDay(date, selectedDate); return <button ref={active ? selectedDateButtonRef : undefined} className={`flex min-h-[61px] w-[52px] shrink-0 flex-col items-center justify-center rounded-lg border text-neutral-600 sm:min-h-[66px] sm:w-[66px] ${active ? "border-black bg-[#ffd50d] text-black" : "border-transparent bg-transparent hover:bg-neutral-50"}`} type="button" key={format(date, DAY_FORMAT)} onClick={() => setSelectedDate(date)} aria-pressed={active}><span className="text-[9px] font-semibold sm:text-[10px]">{format(date, "EEE")}</span><strong className="my-[3px] font-display text-base font-bold text-black sm:text-lg">{format(date, "d")}</strong><small className="text-[8px] text-neutral-600 sm:text-[9px]">{format(date, "MMM")}</small></button>; })}
      </div>
      <button className="grid h-8 w-[29px] place-items-center rounded-lg bg-transparent text-neutral-700 hover:bg-neutral-100 sm:h-[34px] sm:w-[34px]" type="button" onClick={() => stepDate(1)} aria-label="Next day"><ChevronRight size={19} /></button>
    </div>
    <div className="mt-3 flex items-center justify-end gap-2">{schedule?.shootDay && <button className="grid h-[34px] w-[34px] place-items-center rounded-lg border border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400 hover:text-black" type="button" onClick={downloadScheduleCsv} aria-label="Download schedule as CSV" title="Download schedule as CSV"><Printer size={16} /></button>}<button className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-[11px] font-semibold text-neutral-700 hover:border-neutral-400 hover:text-black" type="button" onClick={() => { const input = dateInputRef.current; if (!input) return; const showPicker = (input as HTMLInputElement & { showPicker?: () => void }).showPicker; try { if (showPicker) showPicker.call(input); else input.click(); } catch { input.click(); } }}><CalendarDays size={15} /> Choose date</button><input ref={dateInputRef} className="sr-only" type="date" aria-label="Choose schedule date" value={selectedKey} onChange={(event) => { if (event.target.value) chooseDate(startOfDay(parseISO(event.target.value))); }} /></div>

      <div className="mb-[18px] mt-7 flex flex-col items-start justify-between gap-4 sm:mb-[22px] sm:mt-[34px] sm:flex-row sm:items-center"><h2 className="m-0 font-display text-xl font-bold tracking-tight text-black">{isSameDay(selectedDate, new Date()) ? "Today's schedule" : selectedDate > startOfDay(new Date()) ? "Upcoming schedule" : "Previous schedule"}</h2>{user.role === "editor" && <div className="flex flex-wrap gap-2">{schedule?.shootDay && <><button className="inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[7px] border border-neutral-300 bg-white px-3 text-[11px] font-bold text-neutral-800 hover:border-black hover:text-black" type="button" onClick={() => setSceneImportOpen(true)}><Sparkles size={15} /> Import scenes with AI</button><button className="inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[7px] border border-black bg-black px-3 text-[11px] font-bold text-white hover:bg-[#ffd50d] hover:text-black" type="button" onClick={openAddScene}><Plus size={16} /> Add scene</button></>}<button className="inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[7px] border border-black bg-black px-3 text-[11px] font-bold text-white hover:bg-[#ffd50d] hover:text-black disabled:cursor-default disabled:border-neutral-300 disabled:bg-neutral-100 disabled:text-neutral-500" type="button" onClick={() => { setShowSetup(true); setSetupError(""); }} disabled={Boolean(schedule?.shootDay)}><Plus size={16} /> Set up shoot day</button></div>}</div>

    {showSetup && user.role === "editor" && <div className="mb-6 ml-0 max-w-[380px] rounded-[10px] border border-neutral-200 bg-white p-[17px] shadow-[0_9px_28px_#1111110d] sm:ml-auto"><div className="mb-[15px] flex items-start justify-between"><div><strong className="text-[13px]">Set up this shoot day</strong><p className="mt-1 text-[11px] text-neutral-500">{format(selectedDate, "EEEE, MMMM d")}</p></div><button className="grid h-[34px] w-[34px] place-items-center rounded-lg text-neutral-700 hover:bg-neutral-100" type="button" onClick={() => setShowSetup(false)} aria-label="Close"><X size={18} /></button></div><form onSubmit={handleCreateShootDay}><label className="mb-[7px] block text-[11px] font-bold" htmlFor="shoot-notes">Day notes <span className="font-normal text-neutral-500">(optional)</span></label><textarea className="block w-full resize-y rounded-[7px] border border-neutral-300 px-[11px] py-[10px] text-xs leading-relaxed text-black outline-none focus:border-black focus:ring-[3px] focus:ring-[#ffd50d66]" id="shoot-notes" rows={3} maxLength={1000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Add a general note for this shoot day…" />{setupError && <p className="mb-3 mt-2 text-xs text-red-800" role="alert">{setupError}</p>}<button className="mt-3 h-12 w-full rounded-lg border border-black bg-black text-[13px] font-bold text-white hover:bg-[#ffd50d] hover:text-black disabled:cursor-wait disabled:opacity-65" type="submit" disabled={savingShootDay}>{savingShootDay ? "Creating…" : "Create shoot day"}</button></form></div>}

    {sceneDialogOpen && schedule?.shootDay && <SceneDialog key={editingScene?.id ?? "new-scene"} shootDayId={schedule.shootDay.id} scene={editingScene} onClose={() => { setSceneDialogOpen(false); setEditingScene(null); }} onSave={saveScene} />}
    {sceneImportOpen && schedule?.shootDay && <SceneImportDialog shootDayId={schedule.shootDay.id} onClose={() => setSceneImportOpen(false)} onImported={handleImportedScenes} />}
    {deletingScene && <DeleteSceneDialog scene={deletingScene} onClose={() => setDeletingScene(null)} onDelete={removeScene} />}

    {loadingSchedule ? <div className="flex min-h-[210px] flex-col items-center justify-center p-7 text-center text-neutral-500" role="status" aria-live="polite"><span className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-neutral-200 border-r-[#ffd50d] border-t-black" /><p className="mt-[9px] text-xs">Loading schedule…</p></div> : scheduleError ? <div className="flex min-h-[210px] flex-col items-center justify-center p-7 text-center text-red-800" role="alert"><p className="text-xs">{scheduleError}</p><button className="mt-3.5 inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[7px] border border-black bg-black px-3 text-[11px] font-bold text-white hover:bg-[#ffd50d] hover:text-black" type="button" onClick={() => setReloadKey((key) => key + 1)}><RotateCw size={15} /> Try again</button></div> : schedule?.shootDay ? schedule.scenes.length ? <SceneTimeline scenes={schedule.scenes} editor={user.role === "editor"} artistName={user.role === "artist" ? user.name : undefined} onEdit={openEditScene} onDelete={setDeletingScene} /> : <div className="flex min-h-[210px] flex-col items-center justify-center p-7 text-center text-neutral-500"><div className="mb-[9px] grid h-11 w-11 place-items-center rounded-[13px] bg-[#fff6c9] text-black"><CalendarDays size={21} /></div><h3 className="font-display text-sm font-bold text-neutral-800">No scenes scheduled yet</h3><p className="mt-[7px] max-w-[360px] text-xs leading-relaxed">This shoot day is ready for scenes to be added.</p>{user.role === "editor" && <button className="mt-4 inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[7px] border border-black bg-black px-3 text-[11px] font-bold text-white hover:bg-[#ffd50d] hover:text-black" type="button" onClick={openAddScene}><Plus size={16} /> Add first scene</button>}</div> : <div className="flex min-h-[210px] flex-col items-center justify-center p-7 text-center text-neutral-500"><div className="mb-[9px] grid h-11 w-11 place-items-center rounded-[13px] bg-[#fff6c9] text-black"><CalendarDays size={21} /></div><h3 className="font-display text-sm font-bold text-neutral-800">No shoot day planned</h3><p className="mt-[7px] max-w-[360px] text-xs leading-relaxed">There’s no schedule for this date yet.{user.role === "editor" ? " Set up the day to get started." : " Check another date for the production schedule."}</p>{user.role === "editor" && <button className="mt-4 inline-flex min-h-[38px] items-center justify-center gap-[7px] rounded-[7px] border border-black bg-black px-3 text-[11px] font-bold text-white hover:bg-[#ffd50d] hover:text-black" type="button" onClick={() => setShowSetup(true)}><Plus size={16} /> Set up shoot day</button>}</div>}
    {schedule?.shootDay?.notes && <aside className="ml-[81px] mt-[5px] rounded-r-[7px] border-l-[3px] border-[#ffd50d] bg-[#fffbed] px-[15px] py-[13px] sm:ml-32"><strong className="text-[10px]">Day notes</strong><p className="mt-[5px] whitespace-pre-line text-[11px] leading-relaxed text-neutral-600">{schedule.shootDay.notes}</p></aside>}
    {!!schedule?.scenes.length && <p className="mt-[7px] flex items-center justify-end gap-1.5 text-[10px] text-neutral-500"><Clock3 size={14} />{schedule.scenes.length} {schedule.scenes.length === 1 ? "scene" : "scenes"} scheduled</p>}
  </section>;
}
