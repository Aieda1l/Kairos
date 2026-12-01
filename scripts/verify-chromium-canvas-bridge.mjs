import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {chromium} from "@playwright/test";
import {buildChromiumExtension} from "./build-chromium-extension.mjs";

const store=process.argv.includes("--store");
const developmentUrl="http://127.0.0.1:3000/";
const appUrl=store?"https://mykairos.me/":developmentUrl;
const canvasUrl="https://canvas.uw.edu/";
const otherUrl=store?developmentUrl:"http://127.0.0.1:3001/";
const unrelatedUrl="https://example.invalid/";
const marker="RAW_CANVAS_CANARY_DO_NOT_EXPOSE";
const assignments=[
  {assignmentLocalId:"local-submitted",courseId:"120",assignmentId:"340"},
  {assignmentLocalId:"local-graded",courseId:"120",assignmentId:"341"},
];

function html(body){
  return `<!doctype html><html><head><meta charset="utf-8"><link rel="icon" href="data:,"></head><body>${body}</body></html>`;
}

async function bridgeRequest(page,type,payload,requestId=randomUUID()){
  const response=await page.evaluate(({requestId,type,payload})=>new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{
      window.removeEventListener("message",receive);
      reject(new Error(`No ${type} bridge response`));
    },8_000);
    function receive(event){
      if(event.source!==window||event.origin!==location.origin)return;
      const data=event.data;
      if(data?.source!=="kairos-extension"||data.requestId!==requestId)return;
      clearTimeout(timer);
      window.removeEventListener("message",receive);
      resolve(data);
    }
    window.addEventListener("message",receive);
    window.postMessage({source:"kairos-page",type,protocolVersion:1,requestId,...(payload?{payload}:{})},location.origin);
  }),{requestId,type,payload});
  assert.equal(response.source,"kairos-extension");
  assert.equal(response.protocolVersion,1);
  assert.equal(response.requestId,requestId);
  return response;
}

async function ping(page,expectedCanvas){
  const response=await bridgeRequest(page,"PING");
  assert.equal(response.type,"PONG",JSON.stringify(response));
  assert.equal(response.canvasTabDetected,expectedCanvas);
  assert.equal(response.gradescopeTabDetected,false);
  assert.equal(typeof response.extensionVersion,"string");
}

async function assertOtherOriginHasNoBridge(page){
  const exposed=await page.evaluate(()=>new Promise(resolve=>{
    let exposed=false;
    const receive=event=>{
      if(event.source===window&&event.data?.source==="kairos-extension")exposed=true;
    };
    window.addEventListener("message",receive);
    window.postMessage({source:"kairos-page",type:"PING",protocolVersion:1,requestId:crypto.randomUUID()},location.origin);
    setTimeout(()=>{window.removeEventListener("message",receive);resolve(exposed);},750);
  }));
  assert.equal(exposed,false,"extension bridge responded on an unapproved origin");
}

async function main(){
  const built=await buildChromiumExtension({store});
  const outdir=typeof built==="string"?built:built?.outdir;
  assert.ok(path.isAbsolute(outdir),"extension build must return an absolute outdir");
  const tempRoot=await mkdtemp(path.join(tmpdir(),"kairos-chromium-canvas-"));
  const profileDir=path.join(tempRoot,"profile");
  let context;
  const apiRequests=[];
  const unexpected=[];
  try{
    context=await chromium.launchPersistentContext(profileDir,{
      channel:"chromium",
      headless:true,
      args:[`--disable-extensions-except=${outdir}`,`--load-extension=${outdir}`],
    });
    await context.route("**/*",async route=>{
      const request=route.request();
      const url=new URL(request.url());
      if(request.method()!=="GET"){
        unexpected.push(`${request.method()} ${url.href}`);
        await route.abort();
        return;
      }
      if([appUrl,otherUrl,unrelatedUrl].includes(url.href)){
        await route.fulfill({status:200,contentType:"text/html",body:html("Synthetic Kairos bridge page")});
        return;
      }
      if(url.href===canvasUrl){
        await route.fulfill({status:200,contentType:"text/html",body:html("Synthetic signed-in Canvas page")});
        return;
      }
      const match=url.origin==="https://canvas.uw.edu"
        ?url.pathname.match(/^\/api\/v1\/courses\/(\d+)\/assignments\/(\d+)$/)
        :null;
      if(match&&url.search==="?include%5B%5D=submission"){
        apiRequests.push(url.href);
        const assignment=assignments.find(item=>item.courseId===match[1]&&item.assignmentId===match[2]);
        if(assignment){
          const graded=assignment.assignmentId==="341";
          await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({
            id:Number(assignment.assignmentId),course_id:Number(assignment.courseId),
            description:`<div>${marker}</div>`,
            submission:{workflow_state:graded?"graded":"submitted",submitted_at:"2026-11-29T18:00:00Z",
              posted_at:graded?"2026-11-29T19:00:00Z":null,late:false,missing:false},
          })});
          return;
        }
      }
      unexpected.push(`${request.method()} ${url.href}`);
      await route.abort();
    });

    const app=await context.newPage();
    await app.goto(appUrl);
    await ping(app,false);

    const other=await context.newPage();
    await other.goto(otherUrl);
    await assertOtherOriginHasNoBridge(other);
    await other.goto(unrelatedUrl);
    await assertOtherOriginHasNoBridge(other);
    await other.close();

    const canvas=await context.newPage();
    await canvas.goto(canvasUrl);
    await ping(app,true);

    const probe=await bridgeRequest(app,"CANVAS_BACKGROUND_PROBE");
    assert.deepEqual(probe,{source:"kairos-extension",type:"CANVAS_BACKGROUND_CAPABILITY",protocolVersion:1,
      requestId:probe.requestId,supported:false});

    const mismatched=await bridgeRequest(app,"SYNC_SUBMISSION_STATUS",{
      protocolVersion:1,requestId:randomUUID(),assignments,
    });
    assert.equal(mismatched.type,"ERROR");
    assert.equal(mismatched.errorCode,"INVALID_RESULT");
    assert.equal(apiRequests.length,0,"mismatched IDs must be rejected before Canvas is read");

    const requestId=randomUUID();
    const result=await bridgeRequest(app,"SYNC_SUBMISSION_STATUS",{
      protocolVersion:1,requestId,assignments,
    },requestId);
    assert.equal(result.type,"SYNC_SUBMISSION_STATUS_RESULT",JSON.stringify(result));
    assert.equal(result.payload.requestId,requestId);
    assert.equal(result.payload.protocolVersion,1);
    assert.equal(result.payload.errorCode,null);
    assert.deepEqual(result.payload.results.map(item=>({assignmentLocalId:item.assignmentLocalId,
      courseId:item.courseId,assignmentId:item.assignmentId,state:item.state})),[
      {...assignments[0],state:"submitted"},{...assignments[1],state:"graded"},
    ]);
    for(const item of result.payload.results){
      assert.deepEqual(Object.keys(item).sort(),[
        "assignmentId","assignmentLocalId","checkedAt","courseId","extractorVersion","isLate",
        "isMissing","state","submittedAt",
      ].sort());
      assert.equal(item.extractorVersion,"canvas-api-v1");
      assert.equal(item.submittedAt,"2026-11-29T18:00:00.000Z");
      assert.equal(item.isLate,false);
      assert.equal(item.isMissing,false);
    }
    assert.equal(JSON.stringify(result).includes(marker),false,"raw Canvas content crossed the bridge");
    assert.equal(apiRequests.length,2,"each requested Canvas assignment must be fetched once");
    assert.deepEqual(unexpected,[],"browser attempted a request outside the synthetic fixture");
    console.log("Chromium Canvas bridge: PASS (tab detection, origin, capability, correlated normalized results, network isolation)");
  }finally{
    await context?.close();
    const expectedRoot=path.resolve(tmpdir());
    const resolvedTemp=path.resolve(tempRoot);
    assert.equal(path.dirname(resolvedTemp),expectedRoot,"refusing to remove a path outside the OS temp directory");
    assert.ok(path.basename(resolvedTemp).startsWith("kairos-chromium-canvas-"),"refusing to remove an unrelated temp directory");
    await rm(resolvedTemp,{recursive:true,force:true});
  }
}

await main();
