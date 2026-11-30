import { handleBridgeRequest, type BrowserBrokerAdapter } from "./background/broker";

async function firstTab(url:string):Promise<{id:number}|null>{
  const tabs=await browser.tabs.query({url});
  const tab=tabs.find(candidate=>typeof candidate.id==="number");
  return typeof tab?.id==="number"?{id:tab.id}:null;
}

async function canvasTabs():Promise<Array<{id:number}>>{
  const tabs=await browser.tabs.query({url:"https://canvas.uw.edu/*"});
  return tabs.flatMap(tab=>typeof tab.id==="number"?[{id:tab.id}]:[]);
}

const adapter:BrowserBrokerAdapter={
  // Keep the protocol-v1 field without disclosing the installed version to a webpage.
  extensionVersion:()=>"not-shared",
  findCanvasTab:()=>firstTab("https://canvas.uw.edu/*"),
  findCanvasTabs:canvasTabs,
  sendToCanvasTab:(tabId,request)=>browser.tabs.sendMessage(tabId,request),
  sendToCanvasBackground:(tabId,request)=>browser.tabs.sendMessage(tabId,request),
  findGradescopeTab:()=>firstTab("https://www.gradescope.com/*"),
  sendToGradescopeTab:(tabId,request)=>browser.tabs.sendMessage(tabId,request),
};

browser.runtime.onMessage.addListener((message)=>handleBridgeRequest(message,adapter));
