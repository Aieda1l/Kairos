import {CheckCircle2,AlertTriangle,Clock3} from "lucide-react";
import type {SourceConnection} from "@/lib/assignments/types";
import {Badge} from "@/components/ui/badge";

export function SourceStatus({connection}:{connection:SourceConnection|null}){
  if(!connection)return <Badge><Clock3 size={13}/> Not connected</Badge>;
  const partial=connection.lastErrorCode==="PARTIAL_PARSE"||connection.lastErrorCode==="PARTIAL_SYNC";
  const success=connection.lastSyncStatus==="success"&&!partial;
  const never=connection.lastSyncStatus==="never";
  const label=partial?"Synced with warnings":success?"Connected":never?"Connected · not synced":"Latest sync needs attention";
  const canvas=connection.kind==="canvas";
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <Badge>{success?<CheckCircle2 size={13}/>:never?<Clock3 size={13}/>:<AlertTriangle size={13}/>} {label}</Badge>
      {canvas&&connection.lastSyncCompletedAt&&(
        <span className="text-[var(--muted)]">Last successful sync {new Date(connection.lastSyncCompletedAt).toLocaleString()}</span>
      )}
      {canvas&&(partial||connection.lastSyncStatus==="error")&&connection.lastSyncStartedAt&&(
        <span className="text-[var(--muted)]">Last attempted sync {new Date(connection.lastSyncStartedAt).toLocaleString()}</span>
      )}
    </div>
  );
}
