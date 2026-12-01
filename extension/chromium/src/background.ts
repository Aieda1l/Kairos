import { kairosBridgeRequestV1Schema, kairosBridgeResponseV1Schema } from "@/lib/extension-protocol/bridge";
import { PROTOCOL_VERSION } from "@/lib/extension-protocol/submission-status";
import { handleBridgeRequest, type BrowserBrokerAdapter } from "../../firefox/src/background/broker";

const origins=new Set(["https://mykairos.me","http://localhost:3000","http://127.0.0.1:3000"]);

type Sender={id?:string;url?:string;tab?:{id?:number}};
type ChromeRuntime={
  runtime:{id:string;onMessage:{addListener:(listener:(message:unknown,sender:Sender,sendResponse:(response:unknown)=>void)=>boolean|void)=>void}};
  tabs:{query:(query:{url:string})=>Promise<Array<{id?:number}>>;sendMessage:(tabId:number,message:unknown)=>Promise<unknown>};
};
declare const chrome:ChromeRuntime;

function trustedPage(sender:Sender):boolean{
  if(sender.id!==chrome.runtime.id||typeof sender.tab?.id!=="number"||!sender.url)return false;
  try{return origins.has(new URL(sender.url).origin);}catch{return false;}
}

function error(requestId:string,errorCode:string,message:string){
  return kairosBridgeResponseV1Schema.parse({
    source:"kairos-extension",type:"ERROR",protocolVersion:PROTOCOL_VERSION,requestId,errorCode,message,
  });
}

const adapter:BrowserBrokerAdapter={
  extensionVersion:()=>"not-shared",
  findCanvasTab:async()=>{
    const tabs=await chrome.tabs.query({url:"https://canvas.uw.edu/*"});
    const tab=tabs.find(candidate=>typeof candidate.id==="number");
    return typeof tab?.id==="number"?{id:tab.id}:null;
  },
  sendToCanvasTab:(tabId,request)=>chrome.tabs.sendMessage(tabId,request),
  findGradescopeTab:async()=>{
    const tabs=await chrome.tabs.query({url:"https://www.gradescope.com/*"});
    const tab=tabs.find(candidate=>typeof candidate.id==="number");
    return typeof tab?.id==="number"?{id:tab.id}:null;
  },
  sendToGradescopeTab:(tabId,request)=>chrome.tabs.sendMessage(tabId,request),
};

chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
  if(!trustedPage(sender))return;
  const parsed=kairosBridgeRequestV1Schema.safeParse(message);
  if(!parsed.success)return;
  const request=parsed.data;
  void (async()=>{
    if(request.type==="CANVAS_BACKGROUND_PROBE")return kairosBridgeResponseV1Schema.parse({
      source:"kairos-extension",type:"CANVAS_BACKGROUND_CAPABILITY",protocolVersion:PROTOCOL_VERSION,
      requestId:request.requestId,supported:false,
    });
    if(request.type.startsWith("CANVAS_BACKGROUND_"))return error(
      request.requestId,"EXTENSION_UNAVAILABLE","Background Canvas sync is unavailable in this extension.",
    );
    const response=await handleBridgeRequest(request,adapter);
    if(response.type==="ERROR"&&response.errorCode==="CANVAS_TAB_UNAVAILABLE"){
      return error(request.requestId,"CANVAS_TAB_UNAVAILABLE","Open Canvas, then try again.");
    }
    if(response.type==="ERROR"&&response.errorCode==="GRADESCOPE_TAB_UNAVAILABLE"){
      return error(request.requestId,"GRADESCOPE_TAB_UNAVAILABLE","Open Gradescope, then try again.");
    }
    return response;
  })().then(sendResponse).catch(()=>sendResponse(error(
    request.requestId,"EXTENSION_UNAVAILABLE","Chromium extension communication failed.",
  )));
  return true;
});
