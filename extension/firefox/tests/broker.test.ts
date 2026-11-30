import { describe, expect, it, vi } from "vitest";
import { handleBridgeRequest, type BrowserBrokerAdapter } from "../src/background/broker";

const requestId="11111111-1111-4111-8111-111111111111";
const syncMessage={
  source:"kairos-page" as const,
  type:"SYNC_SUBMISSION_STATUS" as const,
  protocolVersion:1 as const,
  requestId,
  payload:{
    protocolVersion:1 as const,
    requestId,
    assignments:[{assignmentLocalId:"local-1",courseId:"999",assignmentId:"4242"}],
  },
};
const gradescopeDiscoverMessage={
  source:"kairos-page" as const,
  type:"GRADESCOPE_DISCOVER_COURSES" as const,
  protocolVersion:1 as const,
  requestId,
  payload:{protocolVersion:1 as const,requestId},
};
const adapter=(overrides:Partial<BrowserBrokerAdapter>={}):BrowserBrokerAdapter=>({
  extensionVersion:()=>"0.3.0",
  findCanvasTab:async()=>null,
  sendToCanvasTab:vi.fn(),
  findGradescopeTab:async()=>null,
  sendToGradescopeTab:vi.fn(),
  ...overrides,
});

describe("handleBridgeRequest",()=>{
  it("reports background capability only when a Canvas content script supports it",async()=>{
    const probe={source:"kairos-page",type:"CANVAS_BACKGROUND_PROBE",protocolVersion:1,requestId};
    await expect(handleBridgeRequest(probe,adapter({findCanvasTabs:async()=>[{id:7}],sendToCanvasBackground:async()=>undefined}))).resolves.toMatchObject({type:"CANVAS_BACKGROUND_CAPABILITY",supported:false});
    await expect(handleBridgeRequest(probe,adapter({findCanvasTabs:async()=>[{id:7}],sendToCanvasBackground:async()=>({source:"kairos-extension-internal",type:"CANVAS_BACKGROUND_CAPABILITY",protocolVersion:1,requestId,supported:true})}))).resolves.toMatchObject({type:"CANVAS_BACKGROUND_CAPABILITY",supported:true});
  });

  it("starts a background job with an immediate pending state and reads it across Canvas tabs",async()=>{
    const start={source:"kairos-page",type:"CANVAS_BACKGROUND_START",protocolVersion:1,requestId,payload:syncMessage.payload};
    const read={source:"kairos-page",type:"CANVAS_BACKGROUND_READ",protocolVersion:1,requestId};
    const sendToCanvasBackground=vi.fn(async(tabId:number,message:{type:string})=>({
      source:"kairos-extension-internal",protocolVersion:1,requestId,
      type:message.type==="CANVAS_BACKGROUND_PROBE"?"CANVAS_BACKGROUND_CAPABILITY":"CANVAS_BACKGROUND_STATE",
      ...(message.type==="CANVAS_BACKGROUND_PROBE"?{supported:true}:{status:tabId===8?"complete":"missing",...(tabId===8?{payload:{protocolVersion:1,requestId,results:[],errorCode:null}}:{})}),
    }));
    const available=adapter({findCanvasTabs:async()=>[{id:7},{id:8}],sendToCanvasBackground});
    await expect(handleBridgeRequest(read,available)).resolves.toMatchObject({type:"CANVAS_BACKGROUND_STATE",status:"complete"});
    await expect(handleBridgeRequest(start,available)).resolves.toMatchObject({type:"CANVAS_BACKGROUND_STATE",status:"complete"});
    expect(sendToCanvasBackground.mock.calls.some(([,{type}])=>type==="CANVAS_BACKGROUND_START")).toBe(false);
  });

  it("forwards one validated start to a capable Canvas content script",async()=>{
    const sendToCanvasBackground=vi.fn(async(_tabId:number,message:{type:string})=>({
      source:"kairos-extension-internal",protocolVersion:1,requestId,
      type:message.type==="CANVAS_BACKGROUND_PROBE"?"CANVAS_BACKGROUND_CAPABILITY":"CANVAS_BACKGROUND_STATE",
      ...(message.type==="CANVAS_BACKGROUND_PROBE"?{supported:true}:{status:message.type==="CANVAS_BACKGROUND_START"?"pending":"missing"}),
    }));
    const result=await handleBridgeRequest({source:"kairos-page",type:"CANVAS_BACKGROUND_START",protocolVersion:1,requestId,payload:syncMessage.payload},adapter({
      findCanvasTabs:async()=>[{id:7}],sendToCanvasBackground,
    }));
    expect(result).toMatchObject({type:"CANVAS_BACKGROUND_STATE",status:"pending",requestId});
    expect(sendToCanvasBackground.mock.calls.filter(([,message])=>message.type==="CANVAS_BACKGROUND_START")).toHaveLength(1);
  });

  it("does not dispatch START to another tab after the first capable tab gives an uncertain result",async()=>{
    const sends:number[]=[];
    const sendToCanvasBackground=vi.fn(async(tabId:number,message:{type:string})=>{
      if(message.type==="CANVAS_BACKGROUND_START"){
        sends.push(tabId);
        throw new Error("response lost after dispatch");
      }
      return {source:"kairos-extension-internal",protocolVersion:1,requestId,
        type:message.type==="CANVAS_BACKGROUND_PROBE"?"CANVAS_BACKGROUND_CAPABILITY":"CANVAS_BACKGROUND_STATE",
        ...(message.type==="CANVAS_BACKGROUND_PROBE"?{supported:true}:{status:"missing"})};
    });
    const result=await handleBridgeRequest({source:"kairos-page",type:"CANVAS_BACKGROUND_START",protocolVersion:1,requestId,payload:syncMessage.payload},adapter({
      findCanvasTabs:async()=>[{id:7},{id:8}],sendToCanvasBackground,
    }));
    expect(result).toMatchObject({type:"ERROR",errorCode:"INVALID_RESULT"});
    expect(sends).toEqual([7]);
  });

  it("acknowledges a matching completed job across open Canvas tabs",async()=>{
    const sends:number[]=[];
    const result=await handleBridgeRequest({source:"kairos-page",type:"CANVAS_BACKGROUND_ACK",protocolVersion:1,requestId},adapter({
      findCanvasTabs:async()=>[{id:7},{id:8}],
      sendToCanvasBackground:async(tabId,message)=>{
        if(message.type==="CANVAS_BACKGROUND_ACK")sends.push(tabId);
        if(tabId===8&&message.type==="CANVAS_BACKGROUND_READ")return {
          source:"kairos-extension-internal",type:"CANVAS_BACKGROUND_STATE",protocolVersion:1,requestId,status:"complete",
          payload:{protocolVersion:1,requestId,results:[],errorCode:null},
        };
        return {source:"kairos-extension-internal",type:"CANVAS_BACKGROUND_STATE",protocolVersion:1,requestId,status:"missing"};
      },
    }));
    expect(result).toMatchObject({type:"CANVAS_BACKGROUND_STATE",status:"missing",requestId});
    expect(sends).toEqual([8]);
  });

  it("keeps an uncertain acknowledgment or lookup distinct from a missing job",async()=>{
    const available=adapter({findCanvasTabs:async()=>[{id:7}],sendToCanvasBackground:async()=>{throw Error("tab message lost");}});
    for(const type of ["CANVAS_BACKGROUND_READ","CANVAS_BACKGROUND_ACK"]){
      await expect(handleBridgeRequest({source:"kairos-page",type,protocolVersion:1,requestId},available))
        .resolves.toMatchObject({type:"ERROR",errorCode:"EXTENSION_TIMEOUT"});
    }
  });

  it("rejects background START batches above 25 locators before sending to Canvas",async()=>{
    const sendToCanvasBackground=vi.fn();
    const payload={...syncMessage.payload,assignments:Array.from({length:26},(_,index)=>({assignmentLocalId:`local-${index}`,courseId:"999",assignmentId:String(index+1)}))};
    await expect(handleBridgeRequest({source:"kairos-page",type:"CANVAS_BACKGROUND_START",protocolVersion:1,requestId,payload},adapter({
      findCanvasTabs:async()=>[{id:7}],sendToCanvasBackground,
    }))).rejects.toThrow();
    expect(sendToCanvasBackground).not.toHaveBeenCalled();
  });

  it("reports both source tab diagnostics without requiring either tab",async()=>{
    await expect(handleBridgeRequest({
      source:"kairos-page",type:"PING",protocolVersion:1,requestId,
    },adapter())).resolves.toMatchObject({
      source:"kairos-extension",
      type:"PONG",
      extensionVersion:"0.3.0",
      canvasTabDetected:false,
      gradescopeTabDetected:false,
    });
  });

  it("preserves the stable Canvas no-tab behavior",async()=>{
    await expect(handleBridgeRequest(syncMessage,adapter())).resolves.toMatchObject({
      source:"kairos-extension",type:"ERROR",errorCode:"CANVAS_TAB_UNAVAILABLE",
    });
  });

  it("forwards only validated Canvas sync payloads to Canvas",async()=>{
    const sendToCanvasTab=vi.fn(async()=>({
      protocolVersion:1,requestId,
      results:[{
        assignmentLocalId:"local-1",courseId:"999",assignmentId:"4242",state:"submitted",
        isLate:false,isMissing:false,submittedAt:null,checkedAt:"2026-10-04T06:00:00.000Z",extractorVersion:"canvas-html-v1",
      }],
      errorCode:null,
    }));
    const result=await handleBridgeRequest(syncMessage,adapter({
      findCanvasTab:async()=>({id:7}),
      sendToCanvasTab,
    }));
    expect(sendToCanvasTab).toHaveBeenCalledWith(7,syncMessage.payload);
    expect(result).toMatchObject({type:"SYNC_SUBMISSION_STATUS_RESULT",payload:{requestId}});
  });

  it("routes Gradescope discovery only to a Gradescope tab",async()=>{
    const sendToGradescopeTab=vi.fn(async()=>({
      protocolVersion:1,requestId,
      courses:[{courseId:"123",shortName:"CSE",fullName:"Course",term:null,year:null}],
      errorCode:null,
    }));
    const result=await handleBridgeRequest(gradescopeDiscoverMessage,adapter({
      findCanvasTab:async()=>({id:7}),
      findGradescopeTab:async()=>({id:9}),
      sendToGradescopeTab,
    }));
    expect(sendToGradescopeTab).toHaveBeenCalledWith(9,gradescopeDiscoverMessage.payload);
    expect(result).toMatchObject({type:"GRADESCOPE_DISCOVER_COURSES_RESULT",payload:{requestId}});
  });

  it("distinguishes a detected Gradescope tab whose content script is unavailable",async()=>{
    const result=await handleBridgeRequest(
      gradescopeDiscoverMessage,
      adapter({
        findGradescopeTab:async()=>({id:9}),
        sendToGradescopeTab:async()=>{throw new Error("Receiving end does not exist.");},
      }),
    );
    expect(result).toMatchObject({
      source:"kairos-extension",
      type:"ERROR",
      errorCode:"INVALID_RESULT",
      message:"Refresh the Gradescope tab after reloading the Kairos extension, then try again.",
    });
  });

  it("returns a stable Gradescope no-tab error",async()=>{
    await expect(handleBridgeRequest(gradescopeDiscoverMessage,adapter())).resolves.toMatchObject({
      source:"kairos-extension",type:"ERROR",errorCode:"GRADESCOPE_TAB_UNAVAILABLE",
    });
  });

  it("rejects malformed page messages instead of forwarding them",async()=>{
    const sendToCanvasTab=vi.fn();
    const sendToGradescopeTab=vi.fn();
    await expect(handleBridgeRequest(
      {...syncMessage,url:"https://evil.example"},
      adapter({findCanvasTab:async()=>({id:7}),sendToCanvasTab,sendToGradescopeTab}),
    )).rejects.toThrow();
    expect(sendToCanvasTab).not.toHaveBeenCalled();
    expect(sendToGradescopeTab).not.toHaveBeenCalled();
  });
});
