"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import type {LucideIcon} from "lucide-react";
import {cn} from "@/lib/ui";

export type WorkspaceNavItem={href:string;label:string;icon:LucideIcon};
export function WorkspaceNavigation({items,label,onNavigate,collapsed=false}:{items:readonly WorkspaceNavItem[];label:string;onNavigate?:()=>void;collapsed?:boolean}){
  const pathname=usePathname();
  return <nav aria-label={label} className="flex flex-col gap-1">{items.map(({href,label: itemLabel,icon:Icon})=><Link key={href} href={href} onClick={onNavigate} aria-label={itemLabel} aria-current={pathname===href?"page":undefined} title={collapsed?itemLabel:undefined} className={cn("flex min-h-11 items-center rounded-xl px-3 text-sm hover:bg-[var(--surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] aria-[current=page]:bg-[var(--surface-muted)] aria-[current=page]:font-semibold",collapsed?"justify-center":"gap-3")}><Icon size={18} aria-hidden="true"/>{!collapsed&&<span>{itemLabel}</span>}</Link>)}</nav>;
}
