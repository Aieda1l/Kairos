"use client";
import {useGuest} from "./guest-provider";
import {GuestSourceCards} from "./guest-source-cards";
import {GuestSyncControls} from "./guest-sync-controls";

export function GuestSources(){
  const guest=useGuest();
  return <div className="space-y-5">
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5">
      <p className="text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">Coursework sources</p>
      <h1 className="mt-1 text-2xl font-semibold">Connect your coursework</h1>
      <p className="mt-2 text-sm text-[var(--muted)]">Choose the sources you use. Each connection brings coursework into this browser.</p>
    </div>
    <p className="text-sm text-[var(--muted)]">Canvas and Ed credentials and responses pass through the server temporarily. Your browser processes the responses in a worker; responses may contain reflected credentials. Coursework is saved in this browser, and credentials stay in memory unless you choose device storage. Closing this tab clears its in-memory credentials; remembered credentials remain on this device.</p>
    <GuestSyncControls/>
    {guest.phase==="ready"&&<div className="flex flex-wrap gap-x-6 gap-y-2 rounded-xl border border-[var(--border)] p-4">{(["Canvas","Gradescope"] as const).map(name=>{
      const field=name==="Canvas"?"automaticCanvas":"automaticGradescope";
      return <label key={field} className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" checked={guest.snapshot.preferences[field]} onChange={event=>{void guest.savePreferences({[field]:event.target.checked});}}/>Check {name} automatically when opened (after 15 minutes)</label>;
    })}</div>}
    <GuestSourceCards/>
  </div>;
}
