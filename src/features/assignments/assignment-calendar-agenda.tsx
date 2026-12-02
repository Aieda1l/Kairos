"use client";

import {createContext,useContext} from "react";
import {formatInTimeZone} from "date-fns-tz";
import type {Assignment} from "@/lib/assignments/types";
import {
  assignmentStatusClasses,
  assignmentStatusLabel,
  isAssignmentResolved,
} from "./assignment-status-badge";

type CalendarDay={
  key:string;
  label:string;
  assignments:readonly Assignment[];
};

type AssignmentCalendarAgendaProps={
  days:readonly CalendarDay[];
  selectedDay:string|null;
  onSelectDay:(key:string|null)=>void;
  onOpenAssignment:(id:string)=>void;
};

const sourceLabels:Record<Assignment["source"],string>={
  canvas:"Canvas",
  gradescope:"Gradescope",
  ed:"Ed",
};

export const AssignmentCalendarTimeZoneContext=createContext("UTC");

export function AssignmentCalendarAgenda({
  days,
  selectedDay,
  onSelectDay,
  onOpenAssignment,
}:AssignmentCalendarAgendaProps){
  const timeZone=useContext(AssignmentCalendarTimeZoneContext);
  const visibleDays=days.filter(day=>(
    (selectedDay===null||day.key===selectedDay)&&day.assignments.length>0
  ));

  return (
    <section
      data-calendar-agenda
      aria-label="Month agenda"
      className="mt-5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
    >
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="font-semibold">Agenda</h3>
        <button
          type="button"
          aria-pressed={selectedDay===null}
          onClick={()=>onSelectDay(null)}
          className="rounded-lg px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
        >
          All dates
        </button>
      </div>

      {visibleDays.length===0 ? (
        <p className="text-sm text-[var(--muted)]">
          {selectedDay ? "No deadlines on this date." : "No deadlines this month."}
        </p>
      ) : (
        <div className="space-y-4">
          {visibleDays.map(day=>(
            <div key={day.key}>
              <h4 className="mb-2 text-sm font-semibold">{day.label}</h4>
              <div className="space-y-2">
                {day.assignments.map(assignment=>(
                  <button
                    key={assignment.id}
                    type="button"
                    aria-label={assignment.title}
                    onClick={()=>onOpenAssignment(assignment.id)}
                    className={`w-full rounded-xl border p-3 text-left ${assignmentStatusClasses(assignment)}`}
                  >
                    <span
                      className={`block break-words font-medium ${isAssignmentResolved(assignment) ? "line-through decoration-2" : ""}`}
                    >
                      {assignment.title}
                    </span>
                    <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                      <span>{sourceLabels[assignment.source]}</span>
                      <span>{assignment.courseName}</span>
                      <time dateTime={assignment.dueAt!}>
                        {formatInTimeZone(new Date(assignment.dueAt!),timeZone,"h:mm a")}
                      </time>
                      <span>{assignmentStatusLabel(assignment)}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
