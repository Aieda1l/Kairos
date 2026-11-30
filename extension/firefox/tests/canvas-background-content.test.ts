import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(()=>{vi.resetModules();vi.unstubAllGlobals();});

describe("Canvas background content listener",()=>{
  it("answers internal probes only from this extension",async()=>{
    let listener:((message:unknown,sender:{id?:string;tab?:{id:number}})=>Promise<unknown>)|undefined;
    vi.stubGlobal("browser",{runtime:{id:"kairos-extension-id",onMessage:{addListener:(callback:typeof listener)=>{listener=callback;}}}});
    await import("../src/content/canvas");
    const probe={source:"kairos-extension-internal",type:"CANVAS_BACKGROUND_PROBE",protocolVersion:1,requestId:"11111111-1111-4111-8111-111111111111"};
    expect(await listener!(probe,{id:"other-extension"})).toBeUndefined();
    expect(await listener!(probe,{id:"kairos-extension-id",tab:{id:9}})).toBeUndefined();
    expect(await listener!(probe,{id:"kairos-extension-id"})).toEqual({...probe,type:"CANVAS_BACKGROUND_CAPABILITY",supported:true});
  });
});
