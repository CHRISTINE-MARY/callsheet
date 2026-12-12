import { useState, type FormEvent } from "react";
import { identifyUser, type AppUser, type UserRole } from "../services/api";

const roles: UserRole[] = ["editor", "artist"];

export default function EntryForm({ onSignedIn }: { onSignedIn: (user: AppUser) => void }) {
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("editor");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setBusy(true);
    try {
      const user = await identifyUser(name, role);
      localStorage.setItem("callsheet.user", JSON.stringify(user));
      onSignedIn(user);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not save your details. Try again.");
    } finally { setBusy(false); }
  }

  return <section className="flex w-full flex-1 items-center justify-center py-10 sm:py-16" aria-label="Choose your name and role">
    <div className="w-full max-w-[480px] rounded-2xl border border-neutral-200 bg-white p-5 shadow-[0_18px_55px_#1111110d] sm:p-8">
      <div className="mb-7 text-center">
        <p className="mb-2 text-[9px] font-bold uppercase tracking-[2px] text-[#725e00]">Production workspace</p>
        <h1 className="m-0 font-display text-[26px] font-bold tracking-tight text-black sm:text-[30px]">Good to have you with us</h1>
        <p className="mx-auto mt-2 max-w-[330px] text-xs leading-relaxed text-neutral-500">Enter your name and role to open the schedule and get the crew on the same page.</p>
      </div>
    <form className="w-full" onSubmit={handleSubmit}>
      <label className="mb-[9px] block text-xs font-bold text-neutral-800" htmlFor="name">Your name</label>
      <input className="h-12 w-full rounded-lg border border-neutral-300 bg-white px-[14px] text-black outline-none placeholder:text-neutral-400 focus:border-black focus:ring-[3px] focus:ring-[#ffd50d66]" id="name" autoComplete="name" maxLength={100} placeholder="e.g. Alex Morgan" required value={name} onChange={(event) => setName(event.target.value)} />
      <fieldset className="mb-5 mt-[22px] border-0 p-0"><legend className="mb-[9px] text-xs font-bold text-neutral-800">I’m joining as</legend>
        <div className="grid grid-cols-1 gap-[10px] min-[381px]:grid-cols-2">{roles.map((option) => <button key={option} className={`flex min-h-[67px] items-start gap-[10px] rounded-lg border p-3 text-left text-black ${role === option ? "border-black bg-[#fffdf2] shadow-[inset_0_0_0_1px_#111]" : "border-neutral-300 bg-white"}`} onClick={() => setRole(option)} type="button" aria-pressed={role === option}><span className={`mt-0.5 h-[15px] w-[15px] shrink-0 rounded-full ${role === option ? "border-[4px] border-black bg-[#ffd50d] shadow-[0_0_0_2px_#ffd50d]" : "border-[1.5px] border-neutral-400"}`} /><span><strong className="block text-xs">{option === "editor" ? "Editor" : "Artist"}</strong><small className="mt-1 block text-[10px] text-neutral-600">{option === "editor" ? "Manage the schedule" : "View your call times"}</small></span></button>)}</div>
      </fieldset>
      {error && <p className="mb-3 text-xs text-red-800" role="alert">{error}</p>}
      <button className="h-12 w-full rounded-lg border border-black bg-black text-[13px] font-bold text-white transition hover:bg-[#ffd50d] hover:text-black active:translate-y-px disabled:cursor-wait disabled:opacity-65" type="submit" disabled={busy}>{busy ? "Saving…" : "Continue to schedule"}</button>
      <p className="mt-3 text-center text-[10px] text-neutral-500">Your details are saved on this device for next time.</p>
    </form>
    </div>
  </section>;
}
