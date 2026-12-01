import assert from "node:assert/strict";
import {randomUUID} from "node:crypto";
import {mkdtemp, readFile, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import path from "node:path";
import {chromium} from "@playwright/test";
import {buildChromiumExtension} from "./build-chromium-extension.mjs";

const store=process.argv.includes("--store");
const developmentUrl="http://127.0.0.1:3000/";
const appUrl=store?"https://mykairos.me/":developmentUrl;
const canvasUrl="https://canvas.uw.edu/";
const gradescopeUrl="https://www.gradescope.com/";
const otherUrl=store?developmentUrl:"http://127.0.0.1:3001/";
const unrelatedUrl="https://example.invalid/";
const marker="RAW_CANVAS_CANARY_DO_NOT_EXPOSE";
const gradescopeMarker="RAW_GRADESCOPE_CANARY_DO_NOT_EXPOSE";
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

async function ping(page,expectedCanvas,expectedGradescope=false){
  const response=await bridgeRequest(page,"PING");
  assert.equal(response.type,"PONG",JSON.stringify(response));
  assert.equal(response.canvasTabDetected,expectedCanvas);
  assert.equal(response.gradescopeTabDetected,expectedGradescope);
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
  const verifyOutdir=path.resolve("artifacts",store?"chromium-verify-store-extension":"chromium-verify-extension");
  const built=await buildChromiumExtension({store,outdir:verifyOutdir});
  const outdir=typeof built==="string"?built:built?.outdir;
  assert.ok(path.isAbsolute(outdir),"extension build must return an absolute outdir");
  const tempRoot=await mkdtemp(path.join(tmpdir(),"kairos-chromium-canvas-"));
  const profileDir=path.join(tempRoot,"profile");
  let context;
  const apiRequests=[];
  const gradescopeRequests=[];
  const unexpected=[];
  const accountFixture=await readFile("extension/firefox/tests/fixtures/gradescope-account-student.html","utf8");
  const courseFixture=await readFile("extension/firefox/tests/fixtures/gradescope-course-student.html","utf8");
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
      if(url.href===gradescopeUrl){
        await route.fulfill({status:200,contentType:"text/html",body:html("Synthetic signed-in Gradescope page")});
        return;
      }
      if(url.origin==="https://www.gradescope.com"&&["/account","/courses/123"].includes(url.pathname)&&!url.search){
        gradescopeRequests.push(`${request.method()} ${url.pathname}`);
        await route.fulfill({status:200,contentType:"text/html",body:
          (url.pathname==="/account"?accountFixture:courseFixture).replace("</body>",`<div hidden>${gradescopeMarker}</div></body>`)});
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

    const missingTabRequestId=randomUUID();
    const noGradescope=await bridgeRequest(app,"GRADESCOPE_DISCOVER_COURSES",{
      protocolVersion:1,requestId:missingTabRequestId,
    },missingTabRequestId);
    assert.equal(noGradescope.type,"ERROR");
    assert.equal(noGradescope.errorCode,"GRADESCOPE_TAB_UNAVAILABLE");
    assert.equal(gradescopeRequests.length,0,"a missing Gradescope tab must not trigger a read");

    const gradescope=await context.newPage();
    await gradescope.goto(gradescopeUrl);
    await ping(app,true,true);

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

    const mismatchedGradescope=await bridgeRequest(app,"GRADESCOPE_SYNC_ASSIGNMENTS",{
      protocolVersion:1,requestId:randomUUID(),courseIds:["123"],
    });
    assert.equal(mismatchedGradescope.type,"ERROR");
    assert.equal(mismatchedGradescope.errorCode,"INVALID_RESULT");
    assert.equal(gradescopeRequests.length,0,"mismatched IDs must be rejected before Gradescope is read");

    const discoveryId=randomUUID();
    const discovery=await bridgeRequest(app,"GRADESCOPE_DISCOVER_COURSES",{
      protocolVersion:1,requestId:discoveryId,
    },discoveryId);
    assert.equal(discovery.type,"GRADESCOPE_DISCOVER_COURSES_RESULT",JSON.stringify(discovery));
    assert.equal(discovery.payload.requestId,discoveryId);
    assert.equal(discovery.payload.protocolVersion,1);
    assert.equal(discovery.payload.errorCode,null);
    assert.deepEqual(discovery.payload.courses,[
      {courseId:"123",shortName:"CSE 331",fullName:"Software Design and Implementation",term:"Autumn",year:"2026"},
      {courseId:"124",shortName:"MATH 308",fullName:"Linear Algebra",term:"Autumn",year:"2026"},
    ]);
    assert.equal(JSON.stringify(discovery).includes(gradescopeMarker),false,"raw Gradescope account content crossed the bridge");

    const syncId=randomUUID();
    const sync=await bridgeRequest(app,"GRADESCOPE_SYNC_ASSIGNMENTS",{
      protocolVersion:1,requestId:syncId,courseIds:["123"],
    },syncId);
    assert.equal(sync.type,"GRADESCOPE_SYNC_ASSIGNMENTS_RESULT",JSON.stringify(sync));
    assert.equal(sync.payload.requestId,syncId);
    assert.equal(sync.payload.protocolVersion,1);
    assert.equal(sync.payload.errorCode,null);
    assert.equal(sync.payload.courses.length,1);
    const course=sync.payload.courses[0];
    assert.equal(course.courseId,"123");
    assert.equal(course.errorCode,null);
    assert.deepEqual(course.assignments.map(item=>({id:item.assignmentId,state:item.state,score:item.gradeScore,max:item.gradeMax})),[
      {id:"456",state:"submitted",score:null,max:null},
      {id:"457",state:"graded",score:"8.5",max:"10"},
      {id:"458",state:"not_submitted",score:null,max:null},
      {id:"459",state:"unknown",score:null,max:null},
      {id:"461",state:"not_submitted",score:null,max:null},
      {id:"460",state:"unknown",score:null,max:null},
    ]);
    assert.equal(course.assignments[1].gradeDisplay,"8.5 / 10");
    for(const item of course.assignments){
      assert.equal(item.extractorVersion,"gradescope-html-v1");
      assert.match(item.checkedAt,/^\d{4}-\d{2}-\d{2}T/);
      if(item.state!=="graded")assert.equal(item.gradeDisplay,null,"unpublished grades must not be exposed");
    }
    assert.deepEqual(course.parseDiagnosticCounts,[{code:"MISSING_STABLE_ID",count:1}]);
    assert.equal(JSON.stringify(sync).includes(gradescopeMarker),false,"raw Gradescope course content crossed the bridge");
    assert.deepEqual(gradescopeRequests,["GET /account","GET /courses/123"],"Gradescope reads must use only the approved paths once");
    assert.deepEqual(unexpected,[],"browser attempted a request outside the synthetic fixture");
    console.log(`Chromium ${store?"store":"development"} bridge: PASS (Canvas and Gradescope tab detection, origin, capability, correlated normalized results, network isolation)`);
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
