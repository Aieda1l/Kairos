"use client";
import { useId, useState } from "react";
import { ExternalLink } from "lucide-react";
import type { Assignment } from "@/lib/assignments/types";
import { AssignmentRowContent } from "./assignment-row-content";
import { AssignmentDetailDialog } from "./assignment-detail-dialog";

export function AssignmentRow({assignment,timeZone}:{assignment:Assignment;timeZone:string}){
  const [open,setOpen]=useState(false);
  const contentId=useId();
  return (
    <>
      <article className="grid grid-cols-[minmax(0,1fr)_auto] items-stretch gap-2 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:items-center sm:gap-3">
        <button
          type="button"
          className="min-w-0 rounded-lg text-left"
          onClick={()=>setOpen(true)}
          aria-label={`View ${assignment.title} details`}
          aria-describedby={contentId}
        >
          <div id={contentId}><AssignmentRowContent assignment={assignment} timeZone={timeZone}/></div>
        </button>
        {assignment.sourceUrl&&(
          <a
            href={assignment.sourceUrl}
            target="_blank"
            rel="noreferrer"
            aria-label={`Open ${assignment.title} in ${assignment.source}`}
            className="grid min-h-11 min-w-11 place-items-center self-end rounded-xl hover:bg-[var(--surface-muted)] sm:self-center"
          >
            <ExternalLink size={17}/>
          </a>
        )}
      </article>
      <AssignmentDetailDialog assignment={assignment} timeZone={timeZone} open={open} onClose={()=>setOpen(false)}/>
    </>
  );
}
