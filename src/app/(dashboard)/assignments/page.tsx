import type {Metadata} from "next";
import {PageHeading} from "@/components/ui/page-heading";
import {AssignmentTable} from "@/features/assignments/assignment-table";
import {D1AssignmentRepository} from "@/lib/db/d1/repositories/assignments";
import {D1SettingsRepository} from "@/lib/db/d1/repositories/settings";
import {getSourceRuntimeContext} from "@/lib/platform/source-runtime";

export const metadata:Metadata={title:"All Assignments — Kairos Account"};

export default async function AssignmentsPage(){
  const {db,scope}=await getSourceRuntimeContext();
  const [assignments,timeZone]=await Promise.all([
    new D1AssignmentRepository(db,scope).list(),
    new D1SettingsRepository(db,scope).getTimeZone(),
  ]);

  return <div className="space-y-6">
    <PageHeading title="All Assignments" description="Search and sort every imported deadline"/>
    <AssignmentTable assignments={assignments} timeZone={timeZone}/>
  </div>;
}
