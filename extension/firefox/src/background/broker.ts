import {
  PROTOCOL_VERSION,
  canvasBatchResultV1Schema,
  type CanvasBatchResultV1,
  type SubmissionSyncRequestV1,
} from "@/lib/extension-protocol/submission-status";
import {
  gradescopeDiscoverResultV1Schema,
  gradescopeSyncResultV1Schema,
  type GradescopeDiscoverRequestV1,
  type GradescopeSyncRequestV1,
} from "@/lib/extension-protocol/gradescope";
import {
  kairosBridgeRequestV1Schema,
  kairosBridgeResponseV1Schema,
  type KairosBridgeResponseV1,
} from "@/lib/extension-protocol/bridge";
import {
  canvasBackgroundInternalResponseV1Schema,
  type CanvasBackgroundInternalRequestV1,
} from "@/lib/extension-protocol/canvas-background";

export type BrowserBrokerAdapter={
  extensionVersion:()=>string;
  findCanvasTab:()=>Promise<{id:number}|null>;
  findCanvasTabs?:()=>Promise<Array<{id:number}>>;
  sendToCanvasTab:(tabId:number,request:SubmissionSyncRequestV1)=>Promise<unknown>;
  sendToCanvasBackground?:(tabId:number,request:CanvasBackgroundInternalRequestV1)=>Promise<unknown>;
  findGradescopeTab:()=>Promise<{id:number}|null>;
  sendToGradescopeTab:(tabId:number,request:GradescopeDiscoverRequestV1|GradescopeSyncRequestV1)=>Promise<unknown>;
};

function bridgeError(
  requestId:string,
  errorCode:string,
  message:string,
):KairosBridgeResponseV1 {
  return kairosBridgeResponseV1Schema.parse({
    source:"kairos-extension",
    type:"ERROR",
    protocolVersion:PROTOCOL_VERSION,
    requestId,
    errorCode,
    message,
  });
}

export async function handleBridgeRequest(
  message:unknown,
  adapter:BrowserBrokerAdapter,
):Promise<KairosBridgeResponseV1> {
  const parsed=kairosBridgeRequestV1Schema.parse(message);

  if(parsed.type==="PING"){
    const [canvasTab,gradescopeTab]=await Promise.all([
      adapter.findCanvasTab(),
      adapter.findGradescopeTab(),
    ]);
    return kairosBridgeResponseV1Schema.parse({
      source:"kairos-extension",
      type:"PONG",
      protocolVersion:PROTOCOL_VERSION,
      requestId:parsed.requestId,
      extensionVersion:adapter.extensionVersion(),
      canvasTabDetected:Boolean(canvasTab),
      gradescopeTabDetected:Boolean(gradescopeTab),
    });
  }

  if(parsed.type==="CANVAS_BACKGROUND_PROBE"||parsed.type==="CANVAS_BACKGROUND_START"||parsed.type==="CANVAS_BACKGROUND_READ"||parsed.type==="CANVAS_BACKGROUND_ACK"){
    const tabs=adapter.findCanvasTabs?await adapter.findCanvasTabs():[await adapter.findCanvasTab()].filter((tab):tab is {id:number}=>tab!==null);
    const send=adapter.sendToCanvasBackground;
    const state=(status:"pending"|"missing"|"complete",payload?:CanvasBatchResultV1):KairosBridgeResponseV1=>kairosBridgeResponseV1Schema.parse({
      source:"kairos-extension",type:"CANVAS_BACKGROUND_STATE",protocolVersion:PROTOCOL_VERSION,
      requestId:parsed.requestId,status,...(status==="complete"?{payload}:{}),
    });
    const query=async(tabId:number,type:"CANVAS_BACKGROUND_PROBE"|"CANVAS_BACKGROUND_READ"|"CANVAS_BACKGROUND_START"|"CANVAS_BACKGROUND_ACK")=>{
      if(!send)return null;
      try{
        const raw=await send(tabId,{
          source:"kairos-extension-internal",protocolVersion:PROTOCOL_VERSION,
          requestId:parsed.requestId,type,
          ...(type==="CANVAS_BACKGROUND_START"&&parsed.type==="CANVAS_BACKGROUND_START"?{payload:parsed.payload}:{}),
        } as CanvasBackgroundInternalRequestV1);
        const response=canvasBackgroundInternalResponseV1Schema.safeParse(raw);
        return response.success&&response.data.requestId===parsed.requestId?response.data:null;
      }catch{return null;}
    };

    if(parsed.type==="CANVAS_BACKGROUND_PROBE"){
      let supported=false;
      for(const tab of tabs){
        const result=await query(tab.id,"CANVAS_BACKGROUND_PROBE");
        if(result?.type==="CANVAS_BACKGROUND_CAPABILITY"&&result.supported){supported=true;break;}
      }
      return kairosBridgeResponseV1Schema.parse({source:"kairos-extension",type:"CANVAS_BACKGROUND_CAPABILITY",protocolVersion:PROTOCOL_VERSION,requestId:parsed.requestId,supported});
    }

    if(parsed.type==="CANVAS_BACKGROUND_START"&&parsed.requestId!==parsed.payload.requestId){
      return bridgeError(parsed.requestId,"INVALID_RESULT","The sync request identifiers did not match.");
    }
    if(parsed.type==="CANVAS_BACKGROUND_START"&&!tabs.length){
      return bridgeError(parsed.requestId,"CANVAS_TAB_UNAVAILABLE","Open Canvas in Firefox, then try again.");
    }
    let unreadable=false;
    for(const tab of tabs){
      const result=await query(tab.id,"CANVAS_BACKGROUND_READ");
      if(!result||result.type!=="CANVAS_BACKGROUND_STATE"){unreadable=true;continue;}
      if(result?.type==="CANVAS_BACKGROUND_STATE"&&result.status!=="missing"){
        if(parsed.type==="CANVAS_BACKGROUND_ACK"){
          const acknowledged=await query(tab.id,"CANVAS_BACKGROUND_ACK");
          if(acknowledged?.type==="CANVAS_BACKGROUND_STATE"&&acknowledged.status==="missing")return state("missing");
          return bridgeError(parsed.requestId,"EXTENSION_TIMEOUT","Canvas did not confirm that the background job was released.");
        }
        return state(result.status,result.status==="complete"?result.payload:undefined);
      }
    }
    if(parsed.type==="CANVAS_BACKGROUND_READ"||parsed.type==="CANVAS_BACKGROUND_ACK")return unreadable
      ?bridgeError(parsed.requestId,"EXTENSION_TIMEOUT","Canvas did not confirm the background job status.")
      :state("missing");
    for(const tab of tabs){
      const probe=await query(tab.id,"CANVAS_BACKGROUND_PROBE");
      if(probe?.type!=="CANVAS_BACKGROUND_CAPABILITY"||!probe.supported)continue;
      const result=await query(tab.id,"CANVAS_BACKGROUND_START");
      if(result?.type==="CANVAS_BACKGROUND_STATE"&&result.status!=="missing"){
        return state(result.status,result.status==="complete"?result.payload:undefined);
      }
      return bridgeError(parsed.requestId,"INVALID_RESULT","Canvas did not acknowledge the background request. Read its status before retrying.");
    }
    return bridgeError(parsed.requestId,"INVALID_RESULT","Refresh the Canvas tab after reloading the Kairos extension, then try again.");
  }

  if(parsed.requestId!==parsed.payload.requestId){
    return bridgeError(
      parsed.requestId,
      "INVALID_RESULT",
      "The sync request identifiers did not match.",
    );
  }

  if(parsed.type==="SYNC_SUBMISSION_STATUS"){
    const tab=await adapter.findCanvasTab();
    if(!tab){
      return bridgeError(
        parsed.requestId,
        "CANVAS_TAB_UNAVAILABLE",
        "Open Canvas in Firefox, then try again.",
      );
    }

    let payload:CanvasBatchResultV1;
    try{
      payload=canvasBatchResultV1Schema.parse(
        await adapter.sendToCanvasTab(tab.id,parsed.payload),
      );
    }catch{
      return bridgeError(
        parsed.requestId,
        "INVALID_RESULT",
        "Canvas returned an invalid status result.",
      );
    }

    if(payload.requestId!==parsed.requestId){
      return bridgeError(
        parsed.requestId,
        "INVALID_RESULT",
        "Canvas returned a result for a different request.",
      );
    }

    return kairosBridgeResponseV1Schema.parse({
      source:"kairos-extension",
      type:"SYNC_SUBMISSION_STATUS_RESULT",
      protocolVersion:PROTOCOL_VERSION,
      requestId:parsed.requestId,
      payload,
    });
  }

  const tab=await adapter.findGradescopeTab();
  if(!tab){
    return bridgeError(
      parsed.requestId,
      "GRADESCOPE_TAB_UNAVAILABLE",
      "Open Gradescope in Firefox, then try again.",
    );
  }

  if(parsed.type==="GRADESCOPE_DISCOVER_COURSES"){
    let raw:unknown;
    try{
      raw=await adapter.sendToGradescopeTab(tab.id,parsed.payload);
    }catch{
      return bridgeError(
        parsed.requestId,
        "INVALID_RESULT",
        "Refresh the Gradescope tab after reloading the Kairos extension, then try again.",
      );
    }

    const result=gradescopeDiscoverResultV1Schema.safeParse(raw);
    if(!result.success){
      return bridgeError(
        parsed.requestId,
        "INVALID_RESULT",
        "Gradescope returned an invalid course discovery result.",
      );
    }
    const payload=result.data;
    if(payload.requestId!==parsed.requestId){
      return bridgeError(
        parsed.requestId,
        "INVALID_RESULT",
        "Gradescope returned a result for a different request.",
      );
    }
    return kairosBridgeResponseV1Schema.parse({
      source:"kairos-extension",
      type:"GRADESCOPE_DISCOVER_COURSES_RESULT",
      protocolVersion:PROTOCOL_VERSION,
      requestId:parsed.requestId,
      payload,
    });
  }

  let raw:unknown;
  try{
    raw=await adapter.sendToGradescopeTab(tab.id,parsed.payload);
  }catch{
    return bridgeError(
      parsed.requestId,
      "INVALID_RESULT",
      "Refresh the Gradescope tab after reloading the Kairos extension, then try again.",
    );
  }

  const result=gradescopeSyncResultV1Schema.safeParse(raw);
  if(!result.success){
    return bridgeError(
      parsed.requestId,
      "INVALID_RESULT",
      "Gradescope returned an invalid assignment sync result.",
    );
  }
  const payload=result.data;
  if(payload.requestId!==parsed.requestId){
    return bridgeError(
      parsed.requestId,
      "INVALID_RESULT",
      "Gradescope returned a result for a different request.",
    );
  }
  return kairosBridgeResponseV1Schema.parse({
    source:"kairos-extension",
    type:"GRADESCOPE_SYNC_ASSIGNMENTS_RESULT",
    protocolVersion:PROTOCOL_VERSION,
    requestId:parsed.requestId,
    payload,
  });
}
