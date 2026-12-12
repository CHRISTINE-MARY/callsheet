import { useEffect, useState } from "react";
import { Clapperboard, LogOut } from "lucide-react";
import type { AppUser } from "./services/api";
import EntryForm from "./components/EntryForm";
import SchedulePage from "./features/schedule/SchedulePage";

function readSavedUser(): AppUser | null {
  try {
    const saved = localStorage.getItem("callsheet.user");
    if (!saved) return null;
    const user = JSON.parse(saved) as AppUser;
    return user.id && user.name && (user.role === "editor" || user.role === "artist") ? user : null;
  } catch { return null; }
}

export default function App() {
  const [user, setUser] = useState<AppUser | null>(readSavedUser);
  useEffect(() => { document.title = user ? `Callsheet · ${user.name}` : "Callsheet"; }, [user]);

  function switchUser() {
    localStorage.removeItem("callsheet.user");
    setUser(null);
  }

  return <main className="mx-auto flex min-h-screen w-full max-w-[1120px] flex-col px-[22px] sm:px-12">
    <header className="flex h-[72px] shrink-0 items-center justify-between border-b border-neutral-200 sm:h-[88px]">
      <a className="inline-flex items-center gap-[10px] font-display text-[19px] font-extrabold tracking-[-0.8px] text-black no-underline" href="/" aria-label="Callsheet home"><span className="grid h-[34px] w-[34px] place-items-center rounded-[10px] bg-[#ffd50d] text-black"><Clapperboard size={19} /></span><span>callsheet</span></a>
      {user ? <div className="flex items-center gap-2 sm:gap-[22px]"><span className="hidden text-xs font-semibold text-neutral-700 sm:inline">{user.name}</span><button className="inline-flex items-center gap-1.5 border-0 bg-transparent px-0 py-1.5 text-neutral-600 hover:text-black" onClick={switchUser} type="button" aria-label="Switch user"><LogOut size={16} /><span className="hidden text-[11px] sm:inline">Switch user</span></button></div> : null}
    </header>
    {user ? <SchedulePage user={user} /> : <EntryForm onSignedIn={setUser} />}
  </main>;
}
