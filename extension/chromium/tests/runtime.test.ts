import { afterEach, describe, expect, it, vi } from "vitest";

const requestId="11111111-1111-4111-8111-111111111111";
const payload={protocolVersion:1,requestId,assignments:[]};
const pageRequest=(type:string,extra:Record<string,unknown>={})=>({source:"kairos-page",type,protocolVersion:1,requestId,...extra});
const trusted={id:"extension-id",url:"https://mykairos.me/dashboard",tab:{id:3}};

type Listener=(message:unknown,sender:Record<string,unknown>,sendResponse:(response:unknown)=>void)=>boolean|void;

async function background(){
  let listener:Listener|undefined;
  const query=vi.fn(async()=>[{id:7}]);
  const sendMessage=vi.fn(async():Promise<unknown>=>({protocolVersion:1,requestId,results:[],errorCode:null}));
  vi.stubGlobal("chrome",{runtime:{id:"extension-id",onMessage:{addListener:(callback:Listener)=>{listener=callback;}}},tabs:{query,sendMessage}});
  await import("../src/background");
  expect(listener).toBeDefined();
  const dispatch=async(message:unknown,sender:Record<string,unknown>=trusted)=>{
    let respond:(value:unknown)=>void=()=>{};
    const response=new Promise<unknown>(resolve=>{respond=resolve;});
    const keepsChannel=listener!(message,sender,respond);
    return {keepsChannel,response};
  };
  return {dispatch,query,sendMessage};
}

afterEach(()=>{vi.resetModules();vi.unstubAllGlobals();});

describe("Chromium background bridge",()=>{
  it("rejects forged, wrong-origin, and malformed messages before accessing tabs",async()=>{
    const runtime=await background();
    for(const sender of [
      {id:"other",url:"https://mykairos.me/dashboard",tab:{id:3}},
      {id:"extension-id",url:"https://evil.example/page",tab:{id:3}},
      {id:"extension-id",url:"https://mykairos.me.evil.example/",tab:{id:3}},
      {id:"extension-id",url:"https://mykairos.me/dashboard"},
    ])expect((await runtime.dispatch(pageRequest("PING"),sender)).keepsChannel).toBeUndefined();
    expect((await runtime.dispatch({source:"kairos-page",type:"PING",protocolVersion:1,requestId:"bad"})).keepsChannel).toBeUndefined();
    expect(runtime.query).not.toHaveBeenCalled();
  });

  it("reports Canvas and Gradescope presence without exposing installed version",async()=>{
    const runtime=await background();
    const result=await runtime.dispatch(pageRequest("PING"));
    expect(result.keepsChannel).toBe(true);
    await expect(result.response).resolves.toMatchObject({type:"PONG",canvasTabDetected:true,gradescopeTabDetected:true,extensionVersion:"not-shared"});
    expect(runtime.query).toHaveBeenCalledWith({url:"https://canvas.uw.edu/*"});
    expect(runtime.query).toHaveBeenCalledWith({url:"https://www.gradescope.com/*"});
  });

  it("advertises no background support and never dispatches a job",async()=>{
    const runtime=await background();
    const result=await runtime.dispatch(pageRequest("CANVAS_BACKGROUND_PROBE"));
    expect(result.keepsChannel).toBe(true);
    await expect(result.response).resolves.toMatchObject({type:"CANVAS_BACKGROUND_CAPABILITY",supported:false,requestId});
    expect(runtime.sendMessage).not.toHaveBeenCalled();
  });

  it("forwards a foreground Canvas batch and returns its validated result",async()=>{
    const runtime=await background();
    const result=await runtime.dispatch(pageRequest("SYNC_SUBMISSION_STATUS",{payload}));
    expect(result.keepsChannel).toBe(true);
    await expect(result.response).resolves.toMatchObject({type:"SYNC_SUBMISSION_STATUS_RESULT",payload:{requestId,results:[]}});
    expect(runtime.sendMessage).toHaveBeenCalledWith(7,payload);
  });

  it("uses a Chromium neutral error when Canvas has no open tab",async()=>{
    const runtime=await background();
    runtime.query.mockResolvedValueOnce([]);
    const result=await runtime.dispatch(pageRequest("SYNC_SUBMISSION_STATUS",{payload}));
    await expect(result.response).resolves.toMatchObject({type:"ERROR",errorCode:"CANVAS_TAB_UNAVAILABLE",message:"Open Canvas, then try again."});
  });

  it("routes a normalized Gradescope discovery request through the broker",async()=>{
    const runtime=await background();
    runtime.sendMessage.mockResolvedValueOnce({protocolVersion:1,requestId,courses:[],errorCode:null});
    const discovery=await runtime.dispatch(pageRequest("GRADESCOPE_DISCOVER_COURSES",{payload:{protocolVersion:1,requestId}}));
    await expect(discovery.response).resolves.toMatchObject({type:"GRADESCOPE_DISCOVER_COURSES_RESULT",payload:{courses:[]}});
    expect(runtime.query).toHaveBeenCalledWith({url:"https://www.gradescope.com/*"});
    expect(runtime.sendMessage).toHaveBeenCalledWith(7,{protocolVersion:1,requestId});
  });

  it("routes a normalized assignment request and preserves missing-tab errors",async()=>{
    const runtime=await background();
    runtime.sendMessage.mockResolvedValueOnce({protocolVersion:1,requestId,courses:[],errorCode:null});
    const sync=await runtime.dispatch(pageRequest("GRADESCOPE_SYNC_ASSIGNMENTS",{payload:{protocolVersion:1,requestId,courseIds:["123"]}}));
    await expect(sync.response).resolves.toMatchObject({type:"GRADESCOPE_SYNC_ASSIGNMENTS_RESULT",payload:{courses:[]}});
    expect(runtime.sendMessage).toHaveBeenCalledWith(7,{protocolVersion:1,requestId,courseIds:["123"]});
    runtime.query.mockResolvedValueOnce([]);
    const missing=await runtime.dispatch(pageRequest("GRADESCOPE_DISCOVER_COURSES",{payload:{protocolVersion:1,requestId}}));
    await expect(missing.response).resolves.toMatchObject({type:"ERROR",errorCode:"GRADESCOPE_TAB_UNAVAILABLE",message:"Open Gradescope, then try again."});
  });

  it("does not begin background jobs",async()=>{
    const runtime=await background();
    const job=await runtime.dispatch(pageRequest("CANVAS_BACKGROUND_START",{payload}));
    await expect(job.response).resolves.toMatchObject({type:"ERROR"});
    expect(runtime.sendMessage).not.toHaveBeenCalled();
  });
});

describe("Chromium Canvas content script",()=>{
  it("accepts only extension background requests and responds asynchronously",async()=>{
    let listener:Listener|undefined;
    vi.stubGlobal("chrome",{runtime:{id:"extension-id",onMessage:{addListener:(callback:Listener)=>{listener=callback;}}}});
    await import("../src/canvas-content");
    expect(listener).toBeDefined();
    const message={protocolVersion:1,requestId,assignments:[]};
    const response=vi.fn();
    expect(listener!(message,{id:"other"},response)).toBeUndefined();
    expect(listener!(message,{id:"extension-id",tab:{id:3}},response)).toBeUndefined();
    expect(response).not.toHaveBeenCalled();
    expect(listener!(message,{id:"extension-id"},response)).toBe(true);
    await vi.waitFor(()=>expect(response).toHaveBeenCalledWith({protocolVersion:1,requestId,results:[],errorCode:null}));
  });
});
