"use client";
import {useState} from "react";
import {Menu,X} from "lucide-react";
import {Button} from "./ui/button";
import {Sheet} from "./ui/sheet";
import {navItems} from "./app-sidebar";
import {WorkspaceNavigation} from "./workspace-navigation";
import {ThemeToggle} from "./theme-toggle";
import {SignOutControl} from "@/features/account/sign-out-control";
export function MobileNav(){const [open,setOpen]=useState(false);return <><header data-surface="glass" className="surface-panel flex items-center justify-between border-b border-[var(--border)] p-3 lg:hidden"><span className="flex items-center gap-2 font-semibold"><img src="/icon.png" alt="" aria-hidden="true" className="h-8 w-8 rounded-lg"/>Kairos</span><Button variant="ghost" aria-label="Open navigation" onClick={()=>setOpen(true)}><Menu size={20}/></Button></header><Sheet open={open} onClose={()=>setOpen(false)}><div className="mb-6 flex items-center justify-between"><strong>Navigation</strong><Button variant="ghost" aria-label="Close navigation" onClick={()=>setOpen(false)}><X size={20}/></Button></div><WorkspaceNavigation items={navItems} label="Primary" onNavigate={()=>setOpen(false)}/><div className="mt-6 space-y-2"><ThemeToggle/><SignOutControl/></div></Sheet></>;}
