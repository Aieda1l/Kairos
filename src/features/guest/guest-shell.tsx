"use client";
import Link from "next/link";
import {useState,type ReactNode} from "react";
import {CalendarDays,Clock3,ListChecks,Settings,Plug,Menu,X} from "lucide-react";
import {WorkspaceNavigation} from "@/components/workspace-navigation";
import {Button} from "@/components/ui/button";
import {Sheet} from "@/components/ui/sheet";
const items=[{href:"/guest/upcoming",label:"Upcoming",icon:Clock3},{href:"/guest/calendar",label:"Calendar",icon:CalendarDays},{href:"/guest/assignments",label:"Assignments",icon:ListChecks},{href:"/guest/sources",label:"Sources",icon:Plug},{href:"/guest/settings",label:"Settings",icon:Settings}];
const account=<Link prefetch={false} href="/sign-in?returnTo=/upcoming" className="inline-flex min-h-11 items-center rounded-xl border border-[var(--border)] px-4">Use an account</Link>;
export function GuestShell({children}:{children:ReactNode}) {
  const [open,setOpen]=useState(false);
  return <div className="min-h-screen lg:flex"><a href="#guest-main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[var(--surface)] focus:p-3">Skip to content</a>
    <aside data-surface="glass" className="surface-panel hidden w-60 shrink-0 border-r border-[var(--border)] p-3 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto"><div className="mb-5 px-3"><Link href="/guest/upcoming" className="text-xl font-semibold">Kairos</Link><p className="text-sm text-[var(--muted)]">Guest mode · <span>Saved in this browser</span></p></div><div className="flex-1"><WorkspaceNavigation items={items} label="Guest navigation"/></div>{account}</aside>
    <div className="min-w-0 flex-1">
      <header data-surface="glass" className="surface-panel flex items-center justify-between gap-2 border-b border-[var(--border)] p-3 lg:hidden">
        <div><Link href="/guest/upcoming" className="font-semibold">Kairos</Link><p className="text-xs text-[var(--muted)]"><span>Guest mode</span><span className="block sm:inline"><span className="hidden sm:inline"> · </span>Saved in this browser</span></p></div>
        <div className="flex shrink-0 items-center gap-1">
          {!open&&account}
          <Button size="sm" variant="ghost" aria-label="Open navigation" onClick={()=>setOpen(true)}><Menu size={20} aria-hidden="true"/></Button>
        </div>
      </header>
      <main id="guest-main" tabIndex={-1} className="mx-auto w-full max-w-6xl p-4 sm:p-6 lg:p-8">{children}</main>
    </div>
    <Sheet open={open} onClose={()=>setOpen(false)}><div className="mb-6 flex items-center justify-between"><strong>Guest navigation</strong><Button variant="ghost" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={20}/></Button></div><p className="mb-3 text-sm text-[var(--muted)]">Guest mode · <span>Saved in this browser</span></p><WorkspaceNavigation items={items} label="Guest navigation" onNavigate={()=>setOpen(false)}/><div className="mt-6">{account}</div></Sheet>
  </div>;
}
