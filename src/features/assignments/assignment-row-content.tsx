import type {Assignment} from "@/lib/assignments/types";
import {formatDueDate} from "@/lib/dates/format";
import {AssignmentStatusBadge} from "./assignment-status-badge";
import {SourceBadge} from "./source-badge";

export function AssignmentRowContent({assignment,timeZone,metadataIds}:{assignment:Assignment;timeZone:string;metadataIds?:{course:string;due:string;sourceAndStatus:string}}){
  const grade=assignment.gradeDisplay ?? (assignment.gradeScore!==null ? `${assignment.gradeScore}${assignment.gradeMax!==null ? ` / ${assignment.gradeMax}` : ""}` : null);
  return (
    <div className="grid min-w-0 gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(9rem,1fr)_minmax(0,1.4fr)] sm:items-center">
      <div className="min-w-0">
        <h3 className="break-words font-semibold">{assignment.title}</h3>
        <p id={metadataIds?.course} className="mt-1 break-words text-sm text-[var(--muted)]">{assignment.courseName}</p>
      </div>
      <p id={metadataIds?.due} className="text-sm text-[var(--muted)]">{formatDueDate(assignment.dueAt,timeZone)}</p>
      <div id={metadataIds?.sourceAndStatus} className="flex flex-wrap items-center gap-2">
        <SourceBadge source={assignment.source}/>{" "}
        <AssignmentStatusBadge assignment={assignment}/>
        {grade!==null&&<>{" "}<span className="text-sm text-[var(--muted)]">{grade}</span></>}
      </div>
    </div>
  );
}
