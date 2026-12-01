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
      <article className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:flex-row sm:items-center">
        <button
          type="button"
          className="min-w-0 flex-1 rounded-lg text-left"
          onClick={()=>setOpen(true)}
          aria-label={`View ${assignment.title} details`}
          aria-describedby={contentId}
        >
          <div id={contentId}><AssignmentRowContent assignment={assignment} timeZone={timeZone}/></div>
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {assignment.sourceUrl&&(
            <a
              href={assignment.sourceUrl}
              target="_blank"
              rel="noreferrer"
              aria-label={`Open ${assignment.title} in ${assignment.source}`}
              className="grid min-h-11 min-w-11 place-items-center rounded-xl hover:bg-[var(--surface-muted)]"
            >
              <ExternalLink size={17}/>
            </a>
          )}
        </div>
      </article>
      <AssignmentDetailDialog assignment={assignment} timeZone={timeZone} open={open} onClose={()=>setOpen(false)}/>
    </>
  );
}
