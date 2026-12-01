// @vitest-environment jsdom
import fs from "node:fs";
import path from "node:path";
import {afterEach,expect,it,vi} from "vitest";

type Listener=(message:unknown,sender:Record<string,unknown>,sendResponse:(response:unknown)=>void)=>boolean|void;
const requestId="11111111-1111-4111-8111-111111111111";
const accountHtml=fs.readFileSync(path.join(process.cwd(),"extension/firefox/tests/fixtures/gradescope-account-student.html"),"utf8");

async function content(){
  let listener:Listener|undefined;
  vi.stubGlobal("chrome",{runtime:{id:"extension-id",onMessage:{addListener:(callback:Listener)=>{listener=callback;}}}});
  await import("../src/gradescope-content");
  expect(listener).toBeDefined();
  return listener!;
}

afterEach(()=>{vi.resetModules();vi.unstubAllGlobals();});

it("accepts only its service worker's valid discovery request and returns normalized courses asynchronously",async()=>{
  const fetchImpl=vi.fn(async()=>({ok:true,status:200,url:"https://www.gradescope.com/account",text:async()=>accountHtml}));
  vi.stubGlobal("fetch",fetchImpl);
  const listener=await content();
  const request={protocolVersion:1,requestId};
  const response=vi.fn();
  expect(listener(request,{id:"other"},response)).toBeUndefined();
  expect(listener(request,{id:"extension-id",tab:{id:2}},response)).toBeUndefined();
  expect(listener({...request,extra:true},{id:"extension-id"},response)).toBeUndefined();
  expect(fetchImpl).not.toHaveBeenCalled();
  expect(listener(request,{id:"extension-id"},response)).toBe(true);
  await vi.waitFor(()=>expect(response).toHaveBeenCalledWith(expect.objectContaining({protocolVersion:1,requestId,errorCode:null,courses:expect.arrayContaining([expect.objectContaining({courseId:"123"})])})));
  expect(fetchImpl).toHaveBeenCalledWith("/account",{credentials:"include",redirect:"follow"});
});

it("accepts a valid assignment request and rejects malformed course identifiers",async()=>{
  const fetchImpl=vi.fn(async()=>({ok:false,status:404,url:"https://www.gradescope.com/courses/123",text:async()=>""}));
  vi.stubGlobal("fetch",fetchImpl);
  const listener=await content();
  const response=vi.fn();
  const request={protocolVersion:1,requestId,courseIds:["123"]};
  expect(listener({...request,courseIds:["../123"]},{id:"extension-id"},response)).toBeUndefined();
  expect(fetchImpl).not.toHaveBeenCalled();
  expect(listener(request,{id:"extension-id"},response)).toBe(true);
  await vi.waitFor(()=>expect(response).toHaveBeenCalledWith(expect.objectContaining({requestId,courses:[expect.objectContaining({courseId:"123",errorCode:"GRADESCOPE_COURSE_UNAVAILABLE"})]})));
  expect(fetchImpl).toHaveBeenCalledWith("/courses/123",{credentials:"include",redirect:"follow"});
});
