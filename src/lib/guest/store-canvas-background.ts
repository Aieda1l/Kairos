import {canvasBatchResultV1Schema,type CanvasBatchResultV1} from "@/lib/extension-protocol/submission-status";
import {guestSafeCodeSchema,type GuestSafeCode} from "./errors";
import {idbRequest,prepareSnapshot,persistSnapshot,readSnapshot,type Metadata} from "./indexeddb";
import {GUEST_CANVAS_BATCH_SIZE} from "./limits";
import {applyGuestCourseResult} from "./merge";
import {authorizationTime,activeLease,invalid,matchingConnection,parseRegistration,sameRun,validateMembers,type StoredRequest} from "./store-runs";
import type {GuestCanvasBackground,GuestCanvasBackgroundCompletion,GuestRegisteredRequest,GuestSnapshot} from "./types";

const key="canvas-background";
const ackKey="canvas-background-ack";
type PendingAck={jobId:string;expiresAtMs:number};
const lifetimeMs=120_000;
const discarded=(reason:"superseded"|"disconnected"|"expired"|"consumed"):GuestCanvasBackgroundCompletion=>({status:"discarded",reason});
const sameRegistration=(a:GuestRegisteredRequest,b:StoredRequest)=>JSON.stringify({fence:a.fence,intent:a.intent??"provider-read",members:a.members})===JSON.stringify({fence:b.fence,intent:b.intent,members:b.members});
const remainingValid=(record:GuestCanvasBackground,snapshot:GuestSnapshot):boolean=>{
  const memberIds=new Set(record.request.members.canvas.map(m=>m.assignmentLocalId));
  const keys=new Set(snapshot.assignments.filter(a=>a.sourceConnectionId===record.request.fence.connectionId&&!memberIds.has(a.id)).map(a=>a.externalId));
  return new Set(record.remainingKeys).size===record.remainingKeys.length&&record.remainingKeys.every(k=>keys.has(k));
};

export async function rememberCanvasBackground(tx:IDBTransaction,metadata:Metadata,snapshot:GuestSnapshot,input:GuestRegisteredRequest,remainingKeys:string[],at:number):Promise<boolean>{
  const request=parseRegistration(input);
  if(request.fence.operation!=="canvas-status"||request.fence.purpose!=="read"||request.intent!=="provider-read"||request.members.canvas.length<1||request.members.canvas.length>GUEST_CANVAS_BATCH_SIZE||request.members.courseIds.length)invalid();
  validateMembers(request,snapshot);
  const stored:StoredRequest|undefined=await idbRequest(tx.objectStore("requests").get(request.fence.requestId));
  const connection=snapshot.connections.find(c=>c.id===request.fence.connectionId);
  if(await readCanvasBackgroundAck(tx,at))return false;
  if(!sameRun(metadata.lease,request.fence)||!activeLease(metadata.lease,at)||request.fence.deadlineAtMs<=at||!matchingConnection(snapshot,request.fence)||!connection?.enabled||!stored||stored.consumed||!sameRegistration(request,stored))return false;
  const previous:GuestCanvasBackground|undefined=await idbRequest(tx.objectStore("metadata").get(key));
  if(previous&&previous.expiresAtMs>at&&previous.request.fence.datasetId===metadata.datasetId&&previous.request.fence.connectionId===connection.id&&previous.request.fence.connectionGeneration===connection.generation){
    try{validateMembers(previous.request,snapshot);if(remainingValid(previous,snapshot))return false;}catch{}
  }
  const memberIds=new Set(request.members.canvas.map(m=>m.assignmentLocalId));
  const validKeys=new Set(snapshot.assignments.filter(a=>a.sourceConnectionId===connection.id && !memberIds.has(a.id)).map(a=>a.externalId));
  if(new Set(remainingKeys).size!==remainingKeys.length||remainingKeys.some(k=>!validKeys.has(k)))invalid();
  const expiresAtMs=at+lifetimeMs;if(!Number.isSafeInteger(expiresAtMs))invalid();
  tx.objectStore("metadata").put({request,remainingKeys:[...remainingKeys],expiresAtMs} satisfies GuestCanvasBackground,key);
  return true;
}

export async function readCanvasBackground(tx:IDBTransaction,metadata:Metadata,datasetId:string,at:number):Promise<GuestCanvasBackground|null>{
  if(datasetId!==metadata.datasetId)return null;
  const record:GuestCanvasBackground|undefined=await idbRequest(tx.objectStore("metadata").get(key));
  if(!record||record.request.fence.datasetId!==datasetId||at>=record.expiresAtMs)return null;
  const snapshot=await readSnapshot(tx,metadata);
  const c=snapshot.connections.find(c=>c.id===record.request.fence.connectionId&&c.generation===record.request.fence.connectionGeneration&&c.kind==="canvas"&&c.enabled);
  if(!c)return null;
  try{validateMembers(record.request,snapshot);}catch{return null;}
  if(!remainingValid(record,snapshot))return null;
  return record;
}

export async function completeCanvasBackground(tx:IDBTransaction,metadata:Metadata,jobId:string,result:CanvasBatchResultV1,at:number,uuid:()=>string,now:()=>number,check?:()=>void):Promise<GuestCanvasBackgroundCompletion>{
  const record:GuestCanvasBackground|undefined=await idbRequest(tx.objectStore("metadata").get(key));
  if(!record)return discarded("consumed");
  const request=record.request;
  if(request.fence.requestId!==jobId)return discarded("superseded");
  if(metadata.datasetId!==request.fence.datasetId)return discarded("superseded");
  if(at>=record.expiresAtMs)return discarded("expired");
  const snapshot=await readSnapshot(tx,metadata);
  const c=snapshot.connections.find(c=>c.id===request.fence.connectionId&&c.generation===request.fence.connectionGeneration&&c.kind==="canvas"&&c.enabled);
  if(!c)return discarded("disconnected");
  try{validateMembers(request,snapshot);}catch{return discarded("superseded");}
  if(!remainingValid(record,snapshot))return discarded("superseded");
  const parsed=canvasBatchResultV1Schema.safeParse(result);
  if(!parsed.success||parsed.data.requestId!==jobId)invalid();
  const locators=new Map(request.members.canvas.map(m=>[m.assignmentLocalId,m]));
  const seen=new Set<string>();
  for(const row of parsed.data.results){
    const member=locators.get(row.assignmentLocalId);
    if(!member||seen.has(row.assignmentLocalId)||member.courseId!==row.courseId||member.assignmentId!==row.assignmentId)invalid();
    seen.add(row.assignmentLocalId);
  }
  const statuses=[];
  let failedCount=0,code:GuestSafeCode|null=null;
  for(const member of request.members.canvas){
    const row=parsed.data.results.find(r=>r.assignmentLocalId===member.assignmentLocalId);
    if(!row||row.errorCode){failedCount++;code??=row?.errorCode??parsed.data.errorCode??"INVALID_RESULT";continue;}
    const assignment=snapshot.assignments.find(a=>a.id===member.assignmentLocalId)!;
    statuses.push({externalId:assignment.externalId,state:row.state,isLate:row.isLate,isMissing:row.isMissing,submittedAt:row.submittedAt,checkedAt:row.checkedAt,extractorVersion:row.extractorVersion,errorCode:null});
  }
  if(code&&!guestSafeCodeSchema.safeParse(code).success)invalid();
  const applied=applyGuestCourseResult(snapshot,{sourceConnectionId:c.id,connectionGeneration:c.generation,stage:"canvas-status",externalCourseId:null,checkedAt:new Date(at).toISOString(),assignments:[],statuses,courseSucceeded:statuses.length>0,failedCount,code,remainingKeys:record.remainingKeys},new Date(at).toISOString(),uuid);
  const prepared=prepareSnapshot(applied.snapshot,metadata);
  if(authorizationTime(at,now)>=record.expiresAtMs)return discarded("expired");
  check?.();
  const saved=persistSnapshot(tx,prepared,metadata);
  retireCanvasBackground(tx,record);
  return {status:"accepted",snapshot:saved,updatedCount:applied.updatedCount,ignoredCount:applied.ignoredCount,failedCount,code};
}

export async function forgetCanvasBackground(tx:IDBTransaction,jobId:string):Promise<void>{
  const record:GuestCanvasBackground|undefined=await idbRequest(tx.objectStore("metadata").get(key));
  if(record?.request.fence.requestId===jobId)retireCanvasBackground(tx,record);
}

function retireCanvasBackground(tx:IDBTransaction,record:GuestCanvasBackground):void{
  const store=tx.objectStore("metadata");
  store.put({jobId:record.request.fence.requestId,expiresAtMs:record.expiresAtMs} satisfies PendingAck,ackKey);
  store.delete(key);
}

export async function readCanvasBackgroundAck(tx:IDBTransaction,at:number):Promise<string|null>{
  const ack:PendingAck|undefined=await idbRequest(tx.objectStore("metadata").get(ackKey));
  return ack&&at<ack.expiresAtMs?ack.jobId:null;
}

export async function clearCanvasBackgroundAck(tx:IDBTransaction,jobId:string):Promise<void>{
  const store=tx.objectStore("metadata");
  const ack:PendingAck|undefined=await idbRequest(store.get(ackKey));
  if(ack?.jobId===jobId)store.delete(ackKey);
}

export function clearCanvasBackground(tx:IDBTransaction):void{
  const store=tx.objectStore("metadata");
  store.delete(key);store.delete(ackKey);
}
