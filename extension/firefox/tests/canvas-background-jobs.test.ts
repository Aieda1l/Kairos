import { afterEach, describe, expect, it, vi } from "vitest";
import { createCanvasBackgroundJobs } from "../src/canvas/background-jobs";

const requestId="11111111-1111-4111-8111-111111111111";
const otherId="22222222-2222-4222-8222-222222222222";
const request={protocolVersion:1 as const,requestId,assignments:[{assignmentLocalId:"a",courseId:"1",assignmentId:"2"}]};
const result={protocolVersion:1 as const,requestId,results:[],errorCode:null};

afterEach(()=>vi.useRealTimers());

describe("Canvas background jobs",()=>{
  it("acknowledges synchronously, starts one fetch, and serves the result on later reads",async()=>{
    let finish!:(value:typeof result)=>void;
    const fetcher=vi.fn(()=>new Promise<typeof result>(resolve=>{finish=resolve;}));
    const jobs=createCanvasBackgroundJobs(fetcher);
    expect(jobs.start(request)).toEqual({status:"pending"});
    expect(jobs.start(request)).toEqual({status:"pending"});
    await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(jobs.read(requestId)).toEqual({status:"pending"});
    finish(result);
    await vi.waitFor(()=>expect(jobs.read(requestId)).toEqual({status:"complete",payload:result}));
    expect(jobs.start(request)).toEqual({status:"complete",payload:result});
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("keeps one job per Canvas tab and expires it at 120 seconds",async()=>{
    vi.useFakeTimers();
    let finish!:(value:typeof result)=>void;
    const fetcher=vi.fn(()=>new Promise<typeof result>(resolve=>{finish=resolve;}));
    const jobs=createCanvasBackgroundJobs(fetcher);
    expect(jobs.start(request)).toEqual({status:"pending"});
    expect(jobs.read(otherId)).toEqual({status:"missing"});
    expect(jobs.start({...request,requestId:otherId})).toEqual({status:"missing"});
    await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(jobs.read(requestId)).toEqual({status:"missing"});
    finish(result);
    await Promise.resolve();
    expect(jobs.read(requestId)).toEqual({status:"missing"});
    expect(jobs.start({...request,requestId:otherId})).toEqual({status:"pending"});
    await Promise.resolve();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("releases a committed result for the next batch without redispatching an acknowledged ID",async()=>{
    const fetcher=vi.fn(async(input:typeof request)=>({...result,requestId:input.requestId}));
    const jobs=createCanvasBackgroundJobs(fetcher);
    expect(jobs.start(request)).toEqual({status:"pending"});
    await vi.waitFor(()=>expect(jobs.read(requestId).status).toBe("complete"));
    expect(jobs.ack(requestId)).toEqual({status:"missing"});
    expect(jobs.read(requestId)).toEqual({status:"missing"});
    expect(jobs.start(request)).toEqual({status:"missing"});
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(jobs.start({...request,requestId:otherId})).toEqual({status:"pending"});
    await vi.waitFor(()=>expect(jobs.read(otherId).status).toBe("complete"));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
  it("retires and aborts a pending job after an explicit discard",async()=>{
    let signal:AbortSignal|undefined;
    const jobs=createCanvasBackgroundJobs((_request,requestSignal)=>{
      signal=requestSignal;return new Promise(()=>{});
    });
    jobs.start(request);
    await Promise.resolve();
    expect(signal?.aborted).toBe(false);
    jobs.ack(requestId);
    expect(signal?.aborted).toBe(true);
    expect(jobs.read(requestId)).toEqual({status:"missing"});
    expect(jobs.start(request)).toEqual({status:"missing"});
    expect(jobs.start({...request,requestId:otherId})).toEqual({status:"pending"});
    jobs.ack(otherId);
  });
  it("frees the slot when a job fails without producing a usable result",async()=>{
    const fetcher=vi.fn(async()=>{throw Error("Canvas read failed");});
    const jobs=createCanvasBackgroundJobs(fetcher);
    jobs.start(request);
    await vi.waitFor(()=>expect(jobs.read(requestId)).toEqual({status:"missing"}));
    expect(jobs.start(request)).toEqual({status:"missing"});
    expect(jobs.start({...request,requestId:otherId})).toEqual({status:"pending"});
    jobs.ack(otherId);
  });
});
