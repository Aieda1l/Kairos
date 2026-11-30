import {openGuestStore} from "../../../src/lib/guest/store";
import type {GuestCommitChanges,GuestRegisteredRequest} from "../../../src/lib/guest/types";

if(!import.meta.env.KAIROS_GUEST_STORAGE_TEST || !["127.0.0.1","localhost","[::1]"].includes(location.hostname))throw Error("Loopback test fixture only");
const at=Date.parse("2026-10-24T12:00:00.000Z");
const stamp=new Date(at).toISOString();
const now=()=>at;
const assignment={source:"canvas" as const,externalId:"event-1",courseId:"12",courseName:"Math",title:"Homework",releaseAt:null,dueAt:null,lateDueAt:null,status:"pending" as const,sourceStatusText:null,gradeScore:null,gradeMax:null,gradeDisplay:null,sourceUrl:"https://canvas.uw.edu/courses/12/assignments/34",sourceUpdatedAt:null};

export async function backgroundLifecycle(id:string,mutation:"disconnect"|"reset"="disconnect"){
  const store=await openGuestStore({name:`canvas-bg-${id}`,now});
  try{
    const setup=await store.beginRun({pageEpoch:crypto.randomUUID(),nowMs:at,deadlineAtMs:at+180000});if(!setup)throw Error("setup busy");
    const setupFence={datasetId:setup.datasetId,runId:setup.runId,pageEpoch:setup.pageEpoch,generation:setup.generation,requestId:crypto.randomUUID(),operation:"canvas-feed" as const,source:"canvas" as const,purpose:"setup" as const,connectionId:null,connectionGeneration:null,deadlineAtMs:at+15000};
    await store.registerRequest({fence:setupFence,members:{canvas:[],courseIds:[]}},at);
    const changes:GuestCommitChanges={kind:"connect",connection:{id:crypto.randomUUID(),kind:"canvas",enabled:true,generation:1,createdAt:stamp,updatedAt:stamp},courses:[],assignments:[assignment],secret:null};
    const connected=await store.commit(setupFence,changes,at);if(connected.status!=="accepted")throw Error("setup rejected");
    await store.releaseRun(setup);
    const lease=await store.beginRun({pageEpoch:crypto.randomUUID(),nowMs:at,deadlineAtMs:at+180000});if(!lease)throw Error("sync busy");
    const c=connected.snapshot.connections[0],row=connected.snapshot.assignments[0];
    const request:GuestRegisteredRequest={fence:{datasetId:lease.datasetId,runId:lease.runId,pageEpoch:lease.pageEpoch,generation:lease.generation,requestId:crypto.randomUUID(),operation:"canvas-status",source:"canvas",purpose:"read",connectionId:c.id,connectionGeneration:c.generation,deadlineAtMs:at+30000},members:{canvas:[{assignmentLocalId:row.id,courseId:"12",assignmentId:"34"}],courseIds:[]}};
    const registered=await store.registerRequest(request,at);
    const remembered=await store.rememberCanvasBackground?.(request,[],at);
    const duplicateRemember=await store.rememberCanvasBackground?.(request,[],at);
    const pending=await store.readCanvasBackground?.(lease.datasetId,at);
    await store.releaseRun(lease);
    const result={protocolVersion:1 as const,requestId:request.fence.requestId,results:[{...request.members.canvas[0],state:"graded" as const,isLate:false,isMissing:false,submittedAt:null,checkedAt:new Date(at+1000).toISOString(),extractorVersion:"test"}]};
    let rejectedDuplicate=false;
    try{await store.completeCanvasBackground?.(request.fence.requestId,{...result,results:[...result.results,...result.results]},at+1000);}catch{rejectedDuplicate=true;}
    let stoppedBeforeCommit=false;
    try{await store.completeCanvasBackground?.(request.fence.requestId,result,at+1000,()=>{throw Error("Stop waiting");});}catch{stoppedBeforeCommit=true;}
    const pendingAfterAbort=await store.readCanvasBackground?.(lease.datasetId,at+1000);
    const beforeComplete=await store.read();
    const complete=await store.completeCanvasBackground?.(request.fence.requestId,result,at+1000);
    const duplicate=await store.completeCanvasBackground?.(request.fence.requestId,result,at+1000);
    const ackBefore=await store.readCanvasBackgroundAck?.(at+1000);
    await store.clearCanvasBackgroundAck?.(result.requestId);
    const ackAfter=await store.readCanvasBackgroundAck?.(at+1000);
    const after=await store.read();
    const next=await store.beginRun({pageEpoch:crypto.randomUUID(),nowMs:at,deadlineAtMs:at+180000});if(!next)throw Error("next batch busy");
    const nextId=crypto.randomUUID();
    const nextRequest={...request,fence:{...request.fence,runId:next.runId,pageEpoch:next.pageEpoch,generation:next.generation,requestId:nextId}};
    const nextRegistered=await store.registerRequest(nextRequest,at);
    const nextRemembered=await store.rememberCanvasBackground?.(nextRequest,[],at);
    await store.releaseRun(next);
    const expired=await store.completeCanvasBackground?.(nextId,{...result,requestId:nextId},at+120_000);
    const changed=mutation==="reset"?await store.clear(lease.datasetId):await store.disconnect(c.id,c.generation);
    const afterMutation=await store.completeCanvasBackground?.(nextId,{...result,requestId:nextId},at+1000);
    return {registered,remembered,duplicateRemember,pending,rejectedDuplicate,stoppedBeforeCommit,pendingAfterAbort,beforeComplete,complete,duplicate,ackBefore,ackAfter,after,nextRegistered,nextRemembered,expired,afterMutation,mutationPreserved:JSON.stringify(await store.read())===JSON.stringify(changed)};
  }finally{store.close();}
}
