"use client";
import { useId, useMemo, useState } from "react";
import type { Assignment } from "@/lib/assignments/types";
import { AssignmentFilterBar, type FilterState } from "./assignment-filter-bar";
import { SourceBadge } from "./source-badge";
import { AssignmentDetailDialog } from "./assignment-detail-dialog";
import { AssignmentStatusBadge, assignmentStatusLabel } from "./assignment-status-badge";
import { formatDueDate } from "@/lib/dates/format";
import { Table, Th, Td } from "@/components/ui/table";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { AssignmentRowContent } from "./assignment-row-content";

export function AssignmentTable({assignments,timeZone,filters:controlledFilters,onFiltersChange,sort:controlledSort,onSortChange}:{assignments:Assignment[];timeZone:string;filters?:FilterState;onFiltersChange?:(value:FilterState)=>void;sort?:"due"|"status";onSortChange?:(value:"due"|"status")=>void}){
  const compactRowsId=useId();
  const [localFilters,setLocalFilters]=useState<FilterState>({course:"",source:"",search:""});
  const [localSort,setLocalSort]=useState<"due"|"status">("due");
  const filters=controlledFilters??localFilters;
  const sort=controlledSort??localSort;
  const setFilters=(value:FilterState)=>{if(controlledFilters===undefined)setLocalFilters(value);onFiltersChange?.(value);};
  const setSort=(value:"due"|"status")=>{if(controlledSort===undefined)setLocalSort(value);onSortChange?.(value);};
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const selected=assignments.find(a=>a.id===selectedId)??null;
  if(selectedId&&!selected)setSelectedId(null);
  const courses=[...new Set(assignments.map(a=>a.courseName))].sort();

  const visible=useMemo(()=>assignments
    .filter(a=>
      (!filters.course||a.courseName===filters.course)&&
      (!filters.source||a.source===filters.source)&&
      (!filters.search||`${a.title} ${a.courseName}`.toLowerCase().includes(filters.search.toLowerCase()))
    )
    .sort((a,b)=>{
      if(sort==="status"){
        const left=assignmentStatusLabel(a);
        const right=assignmentStatusLabel(b);
        const comparison=left.localeCompare(right);
        if(comparison) return comparison;
      }
      const av=a.dueAt?Date.parse(a.dueAt):Number.POSITIVE_INFINITY;
      const bv=b.dueAt?Date.parse(b.dueAt):Number.POSITIVE_INFINITY;
      return av-bv||a.title.localeCompare(b.title);
    }),[assignments,filters,sort]);

  return (
    <div className="@container space-y-4">
      <AssignmentFilterBar courses={courses} value={filters} onChange={setFilters}/>
      <div className="flex items-end gap-2">
        <div>
          <Label htmlFor="sort-assignments">Sort by</Label>
          <Select id="sort-assignments" value={sort} onChange={e=>setSort(e.target.value as "due"|"status")}>
            <option value="due">Due date</option>
            <option value="status">Status</option>
          </Select>
        </div>
        <span className="pb-3 text-sm text-[var(--muted)]">{visible.length} assignment{visible.length===1?"":"s"}</span>
      </div>
      {visible.length===0 ? <EmptyState title={assignments.length ? "No matching assignments" : "No assignments yet"} description={assignments.length ? "Try a different search or clear your filters." : "Imported assignments will appear here."} action={assignments.length ? <Button variant="secondary" onClick={()=>setFilters({course:"",source:"",search:""})}>Clear filters</Button> : undefined}/> : <>
      <div className="hidden overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] @[52rem]:block">
        <Table>
          <thead><tr><Th>Assignment</Th><Th>Course</Th><Th>Due</Th><Th>Source</Th><Th>Status</Th><Th>Grade</Th></tr></thead>
          <tbody>
            {visible.map(a=>(
              <tr key={a.id}>
                <Td>
                  <button type="button" aria-label={`View ${a.title} details`} className="min-h-11 text-left font-medium" onClick={()=>setSelectedId(a.id)}>
                    {a.title}
                  </button>
                </Td>
                <Td>{a.courseName}</Td>
                <Td>{formatDueDate(a.dueAt,timeZone)}</Td>
                <Td><SourceBadge source={a.source}/></Td>
                <Td><AssignmentStatusBadge assignment={a}/></Td>
                <Td>{a.gradeDisplay ?? (a.gradeScore!==null ? `${a.gradeScore}${a.gradeMax!==null ? ` / ${a.gradeMax}` : ""}` : "\u2014")}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
      <div className="grid gap-2 @[52rem]:hidden">
        {visible.map((a,index)=>{
          const metadataId=`${compactRowsId}-${index}`;
          const metadataIds={course:`${metadataId}-course`,due:`${metadataId}-due`,sourceAndStatus:`${metadataId}-source-status`};
          return <button
            key={a.id}
            type="button"
            aria-label={`View ${a.title} details`}
            aria-describedby={`${metadataIds.course} ${metadataIds.due} ${metadataIds.sourceAndStatus}`}
            onClick={()=>setSelectedId(a.id)}
            className="min-h-11 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left"
          >
            <AssignmentRowContent assignment={a} timeZone={timeZone} metadataIds={metadataIds}/>
          </button>
        })}
      </div>
      </>}
      {selected&&<AssignmentDetailDialog assignment={selected} timeZone={timeZone} open onClose={()=>setSelectedId(null)}/>}
    </div>
  );
}
