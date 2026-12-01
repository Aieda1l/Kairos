"use client";
import {useState} from "react";
import {CalendarDays,Clock3,ListChecks,Settings,Plug,PanelLeftClose,PanelLeftOpen} from "lucide-react";
import {ThemeToggle} from "./theme-toggle";
import {Button} from "./ui/button";
import {WorkspaceNavigation} from "./workspace-navigation";
import {cn} from "@/lib/ui";
import {SignOutControl} from "@/features/account/sign-out-control";
export const navItems=[{href:"/upcoming",label:"Upcoming",icon:Clock3},{href:"/calendar",label:"Calendar",icon:CalendarDays},{href:"/assignments",label:"All Assignments",icon:ListChecks},{href:"/sources",label:"Sources",icon:Plug},{href:"/settings",label:"Settings",icon:Settings}];
export function AppSidebar(){const[collapsed,setCollapsed]=useState(false);return <aside data-surface="glass" className={cn("surface-panel hidden shrink-0 border-r border-[var(--border)] p-3 lg:sticky lg:top-0 lg:flex lg:h-screen lg:flex-col lg:overflow-y-auto",collapsed?"w-20":"w-60")}><div className={cn("mb-5 flex min-h-11 items-center gap-2",collapsed?"flex-col":"justify-between")}><div className="flex min-w-0 items-center gap-2"><img src="/icon.png" alt="" aria-hidden="true" className="h-8 w-8 shrink-0 rounded-lg"/>{!collapsed&&<div className="min-w-0"><p className="truncate text-sm font-semibold">Kairos</p><p className="truncate text-xs text-[var(--muted)]">Local deadline dashboard</p></div>}</div><Button variant="ghost" size="sm" aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} onClick={()=>setCollapsed(v=>!v)}>{collapsed?<PanelLeftOpen size={18}/>:<PanelLeftClose size={18}/>}</Button></div><div className="flex-1"><WorkspaceNavigation items={navItems} label="Primary" collapsed={collapsed}/></div><div className="space-y-2 border-t border-[var(--border)] pt-3"><div className={cn(collapsed&&"flex justify-center")}><ThemeToggle/></div><SignOutControl compact={collapsed}/></div></aside>;}
