import {expect,test} from "@playwright/test";

test("guest defaults use the browser timezone with safe fallback on creation and reset",async({page})=>{
  await page.goto("/");
  const results=await page.evaluate(async()=>{
    const path="/tests/e2e/fixtures/guest-store-harness.ts";
    return (await import(/* @vite-ignore */ path) as typeof import("./fixtures/guest-store-harness")).defaultChecks();
  });
  for(const [index,result] of results.entries())for(const snapshot of [result.initial,result.reset]){
    expect(snapshot.preferences).toEqual({timeZone:index===0?"Asia/Tokyo":"America/Los_Angeles",filters:{course:"",source:"",search:""},sort:"due",automaticCanvas:true,automaticGradescope:true});
    expect(snapshot.connections).toEqual([]);
    expect(snapshot.syncStates).toEqual([]);
  }
});

test("Canvas background status completes after its page run releases the lease exactly once",async({page,context})=>{
  await context.route("**/api/guest/**",route=>route.abort());await page.goto("/");
  const cases=await page.evaluate(async id=>{
    const path="/tests/e2e/fixtures/guest-canvas-background-harness.ts";
    const fixture=await import(/* @vite-ignore */ path) as typeof import("./fixtures/guest-canvas-background-harness");
    return Promise.all([fixture.backgroundLifecycle(id),fixture.backgroundLifecycle(id+"-reset","reset")]);
  },crypto.randomUUID());
  for(const data of cases){
    expect(data.registered).toBe(true);expect(data.remembered).toBe(true);expect(data.duplicateRemember).toBe(false);
    expect(data.pending?.remainingKeys).toEqual([]);
    expect(data.rejectedDuplicate).toBe(true);expect(data.pendingAfterAbort).toEqual(data.pending);
    expect(data.stoppedBeforeCommit).toBe(true);expect(data.beforeComplete.statuses).toEqual([]);
    expect(data.complete).toMatchObject({status:"accepted",updatedCount:1,failedCount:0});
    expect(data.duplicate).toEqual({status:"discarded",reason:"consumed"});
    expect(data.ackBefore).toBe(data.pending?.request.fence.requestId);expect(data.ackAfter).toBeNull();
    expect(data.after.statuses).toEqual([expect.objectContaining({state:"graded"})]);
    expect(data.after.syncStates.find(s=>s.stage==="canvas-status")?.resumeKeys).toEqual([]);
    expect(data.nextRegistered).toBe(true);expect(data.nextRemembered).toBe(true);
    expect(data.expired).toEqual({status:"discarded",reason:"expired"});
    expect(data.afterMutation).toEqual({status:"discarded",reason:"consumed"});
    expect(data.mutationPreserved).toBe(true);
  }
});

test("native guest storage survives reload and aborts all stores atomically",async({page})=>{
  await page.goto("/");
  const initial=await page.evaluate(async()=>{
    const path="/tests/e2e/fixtures/guest-store-harness.ts";
    const h=await import(/* @vite-ignore */ path) as typeof import("./fixtures/guest-store-harness");
    return h.seed("reload");
  });
  await page.reload();
  const result=await page.evaluate(async()=>{
    const path="/tests/e2e/fixtures/guest-store-harness.ts";
    const h=await import(/* @vite-ignore */ path) as typeof import("./fixtures/guest-store-harness");
    return h.storageChecks("reload");
  });
  expect(result.persisted).toEqual(initial);
  expect(result.afterQuotaAbort).toEqual(result.beforeQuotaAbort);
  expect(result.remembered).toBe("remembered-secret");
  expect(result.afterForget.assignments).toEqual(initial.assignments);
  expect(result.afterForget.connections[0].generation).toBeGreaterThan(initial.connections[0].generation);
  expect(result.forgotten).toBeNull();
  expect(result.reentered.assignments).toEqual(initial.assignments);
  expect(result.reentered.connections[0].generation).toBeGreaterThan(result.afterForget.connections[0].generation);
  expect(result.failedCredentialUnchanged).toBe(true);
  expect(result.corruptIdentity).toEqual(result.identityBeforeCorruption);
  expect(result.reset.assignments).toEqual([]);
  expect(result.reset.datasetId).not.toBe(initial.datasetId);
});

test("native guest selection and response membership preserve source provenance",async({page})=>{
  await page.goto("/");
  const r=await page.evaluate(async()=>{
    const path="/tests/e2e/fixtures/guest-store-harness.ts";
    const h=await import(/* @vite-ignore */ path) as typeof import("./fixtures/guest-store-harness");
    return h.membershipChecks();
  });
  expect(r.discovery.courses.every(c=>!c.enabled)).toBe(true);
  expect(r.discovery.syncStates).toEqual([]);
  expect(r.discovery.assignments).toEqual([]);
  expect(r.selection.connections[0].generation).toBe(r.discovery.connections[0].generation+1);
  expect(r.selection.courses[0].id).toBe(r.discovery.courses[0].id);
  expect(r.noop).toEqual(r.selection);
  expect(r.invalidSelection).toBe(true);
  expect(r.invalidMembership).toBe(true);
  expect(r.afterRejected).toEqual(r.beforeRejected);
  expect(r.afterAbort).toEqual(r.beforeAbort);
  expect(r.nativeAborted).toBe(true);
  expect(r.afterNativeAbort).toEqual(r.beforeAbort);
  expect(r.accepted.status).toBe("accepted");
  expect(r.terminal.syncStates[0]).toMatchObject({hasSuccessfulCheck:true,lastErrorCode:"PARTIAL_SYNC",updatedCount:7,failedCount:0});
  expect(r.failedAttempt.syncStates[0]).toMatchObject({hasSuccessfulCheck:false,lastErrorCode:"ED_NETWORK_ERROR",updatedCount:0,failedCount:1,lastSuccessfulAt:r.terminal.syncStates[0].lastSuccessfulAt});
  expect(r.requestCount).toBe(100);
  expect(r.overLimit).toBe(false);
  expect(r.privateRequestLeak).toBe(false);
  expect(r.corruptMetadataFailed).toBe(true);
  expect(r.afterCorruptReset).toEqual(r.beforeCorruptReset);
});
