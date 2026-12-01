import {z} from "zod";
import {gradescopeDiscoverRequestV1Schema,gradescopeSyncRequestV1Schema} from "@/lib/extension-protocol/gradescope";
import {discoverGradescopeCourses,fetchGradescopeAssignments} from "../../firefox/src/gradescope/fetch";

type Sender={id?:string;tab?:{id?:number}};
type ChromeRuntime={runtime:{id:string;onMessage:{addListener:(listener:(message:unknown,sender:Sender,sendResponse:(response:unknown)=>void)=>boolean|void)=>void}}};
declare const chrome:ChromeRuntime;

const requestSchema=z.union([gradescopeDiscoverRequestV1Schema,gradescopeSyncRequestV1Schema]);

chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(sender.id!==chrome.runtime.id||sender.tab)return;
  const parsed=requestSchema.safeParse(message);
  if(!parsed.success)return;
  const work="courseIds" in parsed.data
    ?fetchGradescopeAssignments(parsed.data)
    :discoverGradescopeCourses(parsed.data);
  void work.then(sendResponse).catch(()=>sendResponse(undefined));
  return true;
});
