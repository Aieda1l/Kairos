"use client";
import type { Assignment } from "@/lib/assignments/types";
import { Dialog } from "@/components/ui/dialog";
import { AssignmentStatusBadge } from "./assignment-status-badge";
import { SourceBadge } from "./source-badge";
import { formatDueDate } from "@/lib/dates/format";

function formatTimestamp(value:string,timeZone:string):string {
  return new Date(value).toLocaleString("en-US",{timeZone});
}

function sourceLabel(source:Assignment["source"]):string{
  if(source==="canvas")return "Canvas";
  if(source==="gradescope")return "Gradescope";
  return "Ed";
}

export function AssignmentDetailDialog({
  assignment,
  timeZone,
  open,
  onClose,
}:{
  assignment:Assignment;
  timeZone:string;
  open:boolean;
  onClose:()=>void;
}){
  const status=assignment.submissionStatus;
  const grade=assignment.gradeDisplay ?? (assignment.gradeScore!==null ? `${assignment.gradeScore}${assignment.gradeMax!==null ? ` / ${assignment.gradeMax}` : ""}` : null);
  return (
    <Dialog open={open} onClose={onClose} title={assignment.title}>
      <dl className="grid gap-4 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 text-sm sm:grid-cols-2">
        <div><dt className="text-[var(--muted)]">Course</dt><dd>{assignment.courseName}</dd></div>
        {assignment.releaseAt&&(
          <div><dt className="text-[var(--muted)]">Released</dt><dd>{formatTimestamp(assignment.releaseAt,timeZone)}</dd></div>
        )}
        <div><dt className="text-[var(--muted)]">Due</dt><dd>{formatDueDate(assignment.dueAt,timeZone)}</dd></div>
        {assignment.lateDueAt&&(
          <div><dt className="text-[var(--muted)]">Late due</dt><dd>{formatTimestamp(assignment.lateDueAt,timeZone)}</dd></div>
        )}
        <div><dt className="text-[var(--muted)]">Source</dt><dd className="mt-1"><SourceBadge source={assignment.source}/></dd></div>
        {assignment.sourceStatusText&&(
          <div><dt className="text-[var(--muted)]">Source status</dt><dd>{assignment.sourceStatusText}</dd></div>
        )}
        <div><dt className="text-[var(--muted)]">{assignment.source==="ed"?"Progress":"Submission status"}</dt><dd className="mt-1"><AssignmentStatusBadge assignment={assignment}/></dd></div>
        {grade!==null&&(
          <div><dt className="text-[var(--muted)]">Grade</dt><dd>{grade}</dd></div>
        )}
        {status?.submittedAt&&(
          <div><dt className="text-[var(--muted)]">Submitted at</dt><dd>{formatTimestamp(status.submittedAt,timeZone)}</dd></div>
        )}
        {status?.checkedAt&&(
          <div><dt className="text-[var(--muted)]">Checked</dt><dd>{formatTimestamp(status.checkedAt,timeZone)}</dd></div>
        )}
      </dl>
      {assignment.sourceUrl&&(
        <a
          className="mt-5 inline-flex min-h-11 items-center rounded-xl bg-[var(--accent)] px-4 font-medium text-[var(--accent-foreground)]"
          href={assignment.sourceUrl}
          target="_blank"
          rel="noreferrer"
        >
          Open in {sourceLabel(assignment.source)}
        </a>
      )}
    </Dialog>
  );
}
