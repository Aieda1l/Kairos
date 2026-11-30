import { submissionSyncRequestV1Schema } from "@/lib/extension-protocol/submission-status";
import { fetchCanvasSubmissionStatuses } from "../canvas/fetch-statuses";
import { canvasBackgroundInternalRequestV1Schema } from "@/lib/extension-protocol/canvas-background";
import { createCanvasBackgroundJobs } from "../canvas/background-jobs";

const backgroundJobs=createCanvasBackgroundJobs((request,signal)=>fetchCanvasSubmissionStatuses(request,(input,init)=>{
  signal.throwIfAborted();
  return fetch(input,{...init,signal});
}));

browser.runtime.onMessage.addListener(async(message,sender)=>{
  const internal=canvasBackgroundInternalRequestV1Schema.safeParse(message);
  if(internal.success){
    if(sender.id!==browser.runtime.id||sender.tab)return undefined;
    const request=internal.data;
    const base={source:"kairos-extension-internal" as const,protocolVersion:1 as const,requestId:request.requestId};
    if(request.type==="CANVAS_BACKGROUND_PROBE")return {...base,type:"CANVAS_BACKGROUND_CAPABILITY" as const,supported:true};
    const state=request.type==="CANVAS_BACKGROUND_START"
      ?backgroundJobs.start(request.payload)
      :request.type==="CANVAS_BACKGROUND_ACK"
        ?backgroundJobs.ack(request.requestId)
        :backgroundJobs.read(request.requestId);
    return {...base,type:"CANVAS_BACKGROUND_STATE" as const,...state};
  }
  const parsed=submissionSyncRequestV1Schema.safeParse(message);
  if(!parsed.success)return undefined;
  return fetchCanvasSubmissionStatuses(parsed.data);
});
