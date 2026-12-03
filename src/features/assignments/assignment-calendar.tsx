"use client";

import {useMemo,useState} from "react";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  startOfMonth,
} from "date-fns";
import {formatInTimeZone} from "date-fns-tz";
import {ChevronLeft,ChevronRight} from "lucide-react";
import {Button} from "@/components/ui/button";
import type {Assignment} from "@/lib/assignments/types";
import {
  AssignmentCalendarAgenda,
  AssignmentCalendarTimeZoneContext,
} from "./assignment-calendar-agenda";
import {AssignmentDetailDialog} from "./assignment-detail-dialog";
import {
  assignmentStatusClasses,
  assignmentStatusLabel,
  assignmentVisualState,
  isAssignmentResolved,
} from "./assignment-status-badge";

const weekdays=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"] as const;

function defaultMonth(timeZone:string):Date{
  const [year,month]=formatInTimeZone(new Date(),timeZone,"yyyy-MM")
    .split("-")
    .map(Number);
  return new Date(year,month-1,1);
}

export function AssignmentCalendar({
  assignments,
  timeZone,
  initialMonth,
}:{
  assignments:Assignment[];
  timeZone:string;
  initialMonth?:Date;
}){
  const [month,setMonth]=useState(()=>(
    initialMonth ? startOfMonth(initialMonth) : defaultMonth(timeZone)
  ));
  const [selectedDay,setSelectedDay]=useState<string|null>(null);
  const [selectedId,setSelectedId]=useState<string|null>(null);
  const selectedAssignment=assignments.find(assignment=>assignment.id===selectedId)??null;

  if(selectedId&&!selectedAssignment)setSelectedId(null);

  const buckets=useMemo(()=>{
    const byDay=new Map<string,Assignment[]>();

    for(const assignment of assignments){
      if(!assignment.dueAt)continue;
      const key=formatInTimeZone(new Date(assignment.dueAt),timeZone,"yyyy-MM-dd");
      byDay.set(key,[...(byDay.get(key)??[]),assignment]);
    }

    for(const bucket of byDay.values()){
      bucket.sort((left,right)=>(
        new Date(left.dueAt!).getTime()-new Date(right.dueAt!).getTime()
      ));
    }

    return byDay;
  },[assignments,timeZone]);

  const days=eachDayOfInterval({
    start:startOfMonth(month),
    end:endOfMonth(month),
  }).map(date=>{
    const key=format(date,"yyyy-MM-dd");
    return {
      date,
      key,
      label:format(date,"MMMM d, yyyy"),
      assignments:buckets.get(key)??[],
    };
  });
  const blanks=Array.from({length:startOfMonth(month).getDay()});
  const hasDeadlines=days.some(day=>day.assignments.length>0);

  function changeMonth(delta:number){
    setMonth(current=>addMonths(current,delta));
    setSelectedDay(null);
  }

  return (
    <div className="@container min-w-0">
      <div className="mb-4 flex items-center justify-between">
        <Button
          variant="ghost"
          aria-label="Previous month"
          onClick={()=>changeMonth(-1)}
        >
          <ChevronLeft size={18}/>
        </Button>
        <h2 className="text-lg font-semibold">{format(month,"MMMM yyyy")}</h2>
        <Button
          variant="ghost"
          aria-label="Next month"
          onClick={()=>changeMonth(1)}
        >
          <ChevronRight size={18}/>
        </Button>
      </div>

      <div className="hidden grid-cols-7 gap-px overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--border)] text-xs @min-[48rem]:grid">
        {weekdays.map(day=>(
          <div
            key={day}
            className="bg-[var(--surface-muted)] p-2 text-center font-semibold text-[var(--muted)]"
          >
            {day}
          </div>
        ))}
        {blanks.map((_,index)=>(
          <div
            key={`desktop-blank-${index}`}
            className="min-h-24 bg-[var(--surface)]"
            aria-hidden="true"
          />
        ))}
        {days.map(day=>(
          <div
            key={day.key}
            className="min-h-24 min-w-0 bg-[var(--surface)] p-1.5"
          >
            <span className="mb-1 block text-[var(--muted)]">
              {format(day.date,"d")}
            </span>
            <div className="space-y-1">
              {day.assignments.map(assignment=>(
                <button
                  key={assignment.id}
                  type="button"
                  data-submission-state={assignmentVisualState(assignment)}
                  aria-label={`View ${assignment.title} due ${day.key} · ${assignmentStatusLabel(assignment)}`}
                  onClick={()=>setSelectedId(assignment.id)}
                  className={`block w-full truncate rounded-md border px-1.5 py-1 text-left font-medium hover:outline hover:outline-1 hover:outline-[var(--accent)] ${assignmentStatusClasses(assignment)} ${isAssignmentResolved(assignment) ? "line-through decoration-2" : ""}`}
                >
                  {assignment.title}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      {!hasDeadlines&&(
        <p className="mt-4 hidden text-sm text-[var(--muted)] @min-[48rem]:block">
          No deadlines this month.
        </p>
      )}

      <div className="@min-[48rem]:hidden">
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--border)] text-sm">
          {weekdays.map(day=>(
            <div
              key={day}
              className="bg-[var(--surface-muted)] py-2 text-center text-xs font-semibold text-[var(--muted)]"
            >
              {day}
            </div>
          ))}
          {blanks.map((_,index)=>(
            <div
              key={`narrow-blank-${index}`}
              className="bg-[var(--surface)]"
              aria-hidden="true"
            />
          ))}
          {days.map(day=>{
            const count=day.assignments.length;
            const label=count===0?day.label:`${day.label}, ${count} ${count===1?"assignment":"assignments"}`;
            return (
              <button
                key={day.key}
                type="button"
                aria-label={label}
                aria-pressed={selectedDay===day.key}
                onClick={()=>setSelectedDay(day.key)}
                className={`min-h-12 bg-[var(--surface)] px-1 py-1 text-center hover:bg-[var(--surface-muted)] ${selectedDay===day.key ? "font-bold outline outline-2 outline-inset outline-[var(--accent)]" : ""}`}
              >
                <span>{format(day.date,"d")}</span>
                {count>0&&<span className="block text-xs text-[var(--muted)]">{count}</span>}
              </button>
            );
          })}
        </div>
        <AssignmentCalendarTimeZoneContext.Provider value={timeZone}>
          <AssignmentCalendarAgenda
            days={days}
            selectedDay={selectedDay}
            onSelectDay={setSelectedDay}
            onOpenAssignment={setSelectedId}
          />
        </AssignmentCalendarTimeZoneContext.Provider>
      </div>

      {selectedAssignment&&(
        <AssignmentDetailDialog
          assignment={selectedAssignment}
          timeZone={timeZone}
          open
          onClose={()=>setSelectedId(null)}
        />
      )}
    </div>
  );
}
