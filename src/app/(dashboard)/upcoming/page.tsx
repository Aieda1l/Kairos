import type {Metadata} from "next";
import {AssignmentExplorer} from "@/features/assignments/assignment-explorer";
import {ConnectedSourceSyncControls} from "@/features/sync/connected-source-sync-controls";
import {D1AssignmentRepository} from "@/lib/db/d1/repositories/assignments";
import {D1SourceConnectionRepository} from "@/lib/db/d1/repositories/source-connections";
import {D1SettingsRepository} from "@/lib/db/d1/repositories/settings";
import {getSourceRuntimeContext} from "@/lib/platform/source-runtime";

export const metadata:Metadata={title:"Upcoming — Kairos Account"};

export default async function UpcomingPage(){
  const {db,scope}=await getSourceRuntimeContext();
  const [assignments,connection,timeZone]=await Promise.all([
    new D1AssignmentRepository(db,scope).list(),
    new D1SourceConnectionRepository(db,scope).getByKind("canvas"),
    new D1SettingsRepository(db,scope).getTimeZone(),
  ]);

  return <div className="space-y-6">
    <ConnectedSourceSyncControls canvasConnected={Boolean(connection?.enabled)} heading={{title:"Upcoming",description:`Times shown in ${timeZone}`}}/>
    <AssignmentExplorer
      assignments={assignments}
      timeZone={timeZone}
      canvasConnected={Boolean(connection?.enabled)}
      syncControls={null}
    />
  </div>;
}
