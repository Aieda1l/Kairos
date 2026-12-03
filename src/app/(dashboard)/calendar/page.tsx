import type {Metadata} from "next";
import {PageHeading} from "@/components/ui/page-heading";
import {AssignmentCalendar} from "@/features/assignments/assignment-calendar";
import {D1AssignmentRepository} from "@/lib/db/d1/repositories/assignments";
import {D1SettingsRepository} from "@/lib/db/d1/repositories/settings";
import {getSourceRuntimeContext} from "@/lib/platform/source-runtime";

export const metadata:Metadata={title:"Calendar — Kairos Account"};

export default async function CalendarPage(){
  const {db,scope}=await getSourceRuntimeContext();
  const [assignments,timeZone]=await Promise.all([
    new D1AssignmentRepository(db,scope).list(),
    new D1SettingsRepository(db,scope).getTimeZone(),
  ]);

  return (
    <div>
      <PageHeading title="Calendar" description="See deadlines in context"/>
      <AssignmentCalendar assignments={assignments} timeZone={timeZone}/>
    </div>
  );
}
