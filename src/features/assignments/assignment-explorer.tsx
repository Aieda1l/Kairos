"use client";
import { useId, useMemo, useState, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Surface } from "@/components/ui/surface";
import { Button } from "@/components/ui/button";
import type { Assignment } from "@/lib/assignments/types";
import { groupUpcoming } from "@/lib/assignments/queries";
import type { DueGroup } from "@/lib/dates/classify-due-date";
import { ConnectedSourceSyncControls } from "@/features/sync/connected-source-sync-controls";
import { AssignmentFilterBar, type FilterState } from "./assignment-filter-bar";
import { AssignmentList } from "./assignment-list";

const order:DueGroup[]=["overdue","today","tomorrow","this-week","later","no-due-date"];
const labels:Record<DueGroup,string>={
  overdue:"Overdue",
  today:"Today",
  tomorrow:"Tomorrow",
  "this-week":"This week",
  later:"Later",
  "no-due-date":"No due date",
};

export function AssignmentExplorer({
  assignments,
  timeZone,
  canvasConnected,
  now=new Date(),
  syncControls,
  sourcesHref="/sources",
  filters:controlledFilters,
  onFiltersChange,
}:{
  assignments:Assignment[];
  timeZone:string;
  canvasConnected:boolean;
  now?:Date;
  syncControls?:ReactNode;
  sourcesHref?:string;
  filters?:FilterState;
  onFiltersChange?:(value:FilterState)=>void;
}){
  const [localFilters,setLocalFilters]=useState<FilterState>({course:"",source:"",search:""});
  const [collapsedGroups,setCollapsedGroups]=useState<Partial<Record<DueGroup,boolean>>>({});
  const groupId=useId();
  const filters=controlledFilters??localFilters;
  const setFilters=(value:FilterState)=>{if(controlledFilters===undefined)setLocalFilters(value);onFiltersChange?.(value);};
  const controls=syncControls===undefined?<ConnectedSourceSyncControls canvasConnected={canvasConnected}/>:syncControls;
  const courses=useMemo(()=>[...new Set(assignments.map(a=>a.courseName))].sort(),[assignments]);
  const filtered=useMemo(()=>assignments.filter(a=>
    (!filters.course||a.courseName===filters.course)&&
    (!filters.source||a.source===filters.source)&&
    (!filters.search||`${a.title} ${a.courseName}`.toLowerCase().includes(filters.search.toLowerCase()))
  ),[assignments,filters]);
  const groups=groupUpcoming(filtered,now,timeZone);
  const hasUpcoming=order.some(group=>groups[group].length>0);
  const hasFilters=Boolean(filters.course||filters.source||filters.search);
  const allGroups=groupUpcoming(assignments,now,timeZone);
  const hasAnyUpcoming=order.some(group=>allGroups[group].length>0);

  if(assignments.length===0){
    return (
      <div className="space-y-5">
        {controls}
        <EmptyState title="No assignments yet" description="Connect a source to bring your coursework together." action={<Link href={sourcesHref} className="inline-flex min-h-11 items-center rounded-xl bg-[var(--accent)] px-4 font-medium text-[var(--accent-foreground)]">Connect a source</Link>}/>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {controls&&(syncControls===undefined?<Surface className="p-4">{controls}</Surface>:controls)}
      <AssignmentFilterBar courses={courses} value={filters} onChange={setFilters}/>
      {!hasUpcoming&&(hasFilters&&hasAnyUpcoming
        ? <EmptyState title="No matching assignments" description="Try another search or clear your filters." action={<Button type="button" onClick={()=>setFilters({course:"",source:"",search:""})}>Clear filters</Button>}/>
        : <EmptyState title="Nothing upcoming" description="There are no upcoming assignments to show."/>)}
      {order.map(key=>groups[key].length>0&&(
        <section key={key}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
            <button
              type="button"
              className="flex min-h-11 w-full items-center gap-2 rounded-lg text-left uppercase tracking-wide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
              aria-expanded={!collapsedGroups[key]}
              aria-controls={`${groupId}-${key}`}
              onClick={()=>setCollapsedGroups(current=>({...current,[key]:!current[key]}))}
            >
              {collapsedGroups[key]?<ChevronRight size={16} aria-hidden="true"/>:<ChevronDown size={16} aria-hidden="true"/>}
              {labels[key]} <span className="font-normal">{groups[key].length}</span>
            </button>
          </h2>
          <div id={`${groupId}-${key}`}>
            {!collapsedGroups[key]&&<AssignmentList assignments={groups[key]} timeZone={timeZone}/>}
          </div>
        </section>
      ))}
    </div>
  );
}
