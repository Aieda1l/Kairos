import { submissionSyncRequestV1Schema } from "@/lib/extension-protocol/submission-status";
import { fetchCanvasSubmissionStatuses } from "../../firefox/src/canvas/fetch-statuses";

type Sender={id?:string;tab?:{id?:number}};
type ChromeRuntime={runtime:{id:string;onMessage:{addListener:(listener:(message:unknown,sender:Sender,sendResponse:(response:unknown)=>void)=>boolean|void)=>void}}};
declare const chrome:ChromeRuntime;

chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(sender.id!==chrome.runtime.id||sender.tab)return;
  const parsed=submissionSyncRequestV1Schema.safeParse(message);
  if(!parsed.success)return;
  void fetchCanvasSubmissionStatuses(parsed.data).then(sendResponse).catch(()=>sendResponse(undefined));
  return true;
});
