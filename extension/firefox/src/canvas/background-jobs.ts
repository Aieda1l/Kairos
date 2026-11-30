import {
  canvasBatchResultV1Schema,
  type CanvasBatchResultV1,
  type SubmissionSyncRequestV1,
} from "@/lib/extension-protocol/submission-status";

export const CANVAS_BACKGROUND_JOB_TTL_MS=120_000;
const MAX_ACKNOWLEDGED_JOB_IDS=256;

export type CanvasBackgroundJobState=
  |{status:"pending"|"missing"}
  |{status:"complete";payload:CanvasBatchResultV1};

export function createCanvasBackgroundJobs(
  fetcher:(request:SubmissionSyncRequestV1,signal:AbortSignal)=>Promise<CanvasBatchResultV1>,
  now:()=>number=()=>Date.now(),
){
  let job:{requestId:string;expiresAt:number;state:CanvasBackgroundJobState;timer:ReturnType<typeof setTimeout>;controller:AbortController}|undefined;
  const acknowledged=new Map<string,number>();

  function current(){
    for(const [requestId,expiresAt] of acknowledged){
      if(now()>=expiresAt)acknowledged.delete(requestId);
    }
    if(job&&now()>=job.expiresAt){
      clearTimeout(job.timer);
      job.controller.abort();
      job=undefined;
    }
    return job;
  }

  function read(requestId:string):CanvasBackgroundJobState{
    const active=current();
    return active?.requestId===requestId?active.state:{status:"missing"};
  }

  function start(request:SubmissionSyncRequestV1):CanvasBackgroundJobState{
    const active=current();
    if(active)return active.requestId===request.requestId?active.state:{status:"missing"};
    if(acknowledged.has(request.requestId)||acknowledged.size>=MAX_ACKNOWLEDGED_JOB_IDS)return {status:"missing"};

    const expiresAt=now()+CANVAS_BACKGROUND_JOB_TTL_MS;
    const controller=new AbortController();
    const timer=setTimeout(()=>{
      if(job?.requestId===request.requestId&&job.expiresAt===expiresAt){controller.abort();job=undefined;}
      if(acknowledged.get(request.requestId)===expiresAt)acknowledged.delete(request.requestId);
    },CANVAS_BACKGROUND_JOB_TTL_MS);
    const started={requestId:request.requestId,expiresAt,state:{status:"pending"} as CanvasBackgroundJobState,timer,controller};
    job=started;
    void Promise.resolve().then(()=>{controller.signal.throwIfAborted();return fetcher(request,controller.signal);}).then(raw=>{
      if(current()!==started)return;
      const parsed=canvasBatchResultV1Schema.safeParse(raw);
      started.state=parsed.success&&parsed.data.requestId===request.requestId
        ?{status:"complete",payload:parsed.data}:{status:"missing"};
    }).catch(()=>{
      if(current()===started)started.state={status:"missing"};
    });
    return started.state;
  }

  function ack(requestId:string):CanvasBackgroundJobState{
    const active=current();
    if(active?.requestId===requestId){
      acknowledged.set(requestId,active.expiresAt);
      active.controller.abort();
      job=undefined;
    }
    return {status:"missing"};
  }

  return {start,read,ack};
}
