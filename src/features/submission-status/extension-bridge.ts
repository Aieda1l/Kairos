"use client";

import {z} from "zod";
import {
  canvasBackgroundBridgeRequestV1Schema,
  canvasBackgroundBridgeResponseV1Schema,
} from "@/lib/extension-protocol/canvas-background";
import {
  PROTOCOL_VERSION,
  kairosBridgeResponseV1Schema,
  submissionSyncRequestV1Schema,
  type CanvasBatchResultV1,
  type KairosBridgeRequestV1,
  type KairosBridgeResponseV1,
  type SubmissionSyncErrorCode,
  type SubmissionSyncRequestV1,
} from "@/lib/extension-protocol/submission-status";

const DEFAULT_PING_TIMEOUT_MS = 750;
const DEFAULT_BATCH_TIMEOUT_MS = 30_000;
const BACKGROUND_MESSAGE_TIMEOUT_MS=1500;
const bridgeResponseSchema=z.union([kairosBridgeResponseV1Schema,canvasBackgroundBridgeResponseV1Schema]);
type BackgroundRequest=z.infer<typeof canvasBackgroundBridgeRequestV1Schema>;
type BackgroundResponse=z.infer<typeof canvasBackgroundBridgeResponseV1Schema>;
export type CanvasBackgroundState={status:"pending"|"missing"}|{status:"complete";payload:CanvasBatchResultV1};

export type ExtensionPingResult = {
  extensionVersion: string;
  canvasTabDetected: boolean;
  gradescopeTabDetected: boolean;
};

export class ExtensionBridgeError extends Error {
  constructor(
    public readonly code: SubmissionSyncErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ExtensionBridgeError";
  }
}

function bridgeRoundTrip(
  request: KairosBridgeRequestV1|BackgroundRequest,
  timeoutCode: SubmissionSyncErrorCode,
  timeoutMessage: string,
  timeoutMs: number,
): Promise<KairosBridgeResponseV1|BackgroundResponse> {
  return new Promise((resolve, reject) => {
    let settled = false;

    const cleanup = () => {
      window.removeEventListener("message", onMessage);
      window.clearTimeout(timeout);
    };

    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback();
    };

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== window.location.origin) return;
      const parsed = bridgeResponseSchema.safeParse(event.data);
      if (!parsed.success || parsed.data.requestId !== request.requestId) return;

      finish(() => {
        if (parsed.data.type === "ERROR") {
          reject(new ExtensionBridgeError(parsed.data.errorCode, parsed.data.message));
          return;
        }
        resolve(parsed.data);
      });
    };

    const timeout = window.setTimeout(() => {
      finish(() => reject(new ExtensionBridgeError(timeoutCode, timeoutMessage)));
    }, timeoutMs);

    window.addEventListener("message", onMessage);
    try {
      window.postMessage(request, window.location.origin);
    } catch {
      finish(() =>
        reject(
          new ExtensionBridgeError(
            "EXTENSION_UNAVAILABLE",
            request.type.startsWith("CANVAS_BACKGROUND_")
              ? "Firefox extension not detected"
              : "Kairos extension not detected",
          ),
        ),
      );
    }
  });
}

export async function probeCanvasBackground():Promise<boolean>{
  const response=await bridgeRoundTrip({
    source:"kairos-page",protocolVersion:1,requestId:crypto.randomUUID(),type:"CANVAS_BACKGROUND_PROBE",
  },"EXTENSION_UNAVAILABLE","Firefox extension did not answer the capability check.",DEFAULT_PING_TIMEOUT_MS);
  return response.type==="CANVAS_BACKGROUND_CAPABILITY"&&response.supported;
}

async function backgroundState(request:BackgroundRequest):Promise<CanvasBackgroundState>{
  const response=await bridgeRoundTrip(request,"EXTENSION_TIMEOUT","Firefox extension timed out.",BACKGROUND_MESSAGE_TIMEOUT_MS);
  if(response.type!=="CANVAS_BACKGROUND_STATE")throw new ExtensionBridgeError("INVALID_RESULT","Firefox extension returned an invalid response.");
  if(response.status==="complete"){
    if(response.payload.requestId!==request.requestId)throw new ExtensionBridgeError("INVALID_RESULT","Firefox extension returned an invalid response.");
    return {status:"complete",payload:response.payload};
  }
  return {status:response.status};
}

export function startCanvasBackground(payload:SubmissionSyncRequestV1):Promise<CanvasBackgroundState>{
  return backgroundState(canvasBackgroundBridgeRequestV1Schema.parse({
    source:"kairos-page",protocolVersion:1,requestId:payload.requestId,type:"CANVAS_BACKGROUND_START",payload,
  }));
}

export function readCanvasBackground(requestId:string):Promise<CanvasBackgroundState>{
  return backgroundState({source:"kairos-page",protocolVersion:1,requestId,type:"CANVAS_BACKGROUND_READ"});
}

export function acknowledgeCanvasBackground(requestId:string):Promise<CanvasBackgroundState>{
  return backgroundState({source:"kairos-page",protocolVersion:1,requestId,type:"CANVAS_BACKGROUND_ACK"});
}

export async function pingKairosExtension(
  timeoutMs = DEFAULT_PING_TIMEOUT_MS,
): Promise<ExtensionPingResult> {
  const requestId = crypto.randomUUID();
  const response = await bridgeRoundTrip(
    {
      source: "kairos-page",
      type: "PING",
      protocolVersion: PROTOCOL_VERSION,
      requestId,
    },
    "EXTENSION_UNAVAILABLE",
    "Kairos extension not detected",
    timeoutMs,
  );

  if (response.type !== "PONG") {
    throw new ExtensionBridgeError("INVALID_RESULT", "Kairos extension returned an invalid response.");
  }

  return {
    extensionVersion: response.extensionVersion,
    canvasTabDetected: response.canvasTabDetected,
    gradescopeTabDetected: response.gradescopeTabDetected ?? false,
  };
}

export async function syncExtensionBatch(
  input: SubmissionSyncRequestV1,
  timeoutMs = DEFAULT_BATCH_TIMEOUT_MS,
): Promise<CanvasBatchResultV1> {
  const payload = submissionSyncRequestV1Schema.parse(input);
  const response = await bridgeRoundTrip(
    {
      source: "kairos-page",
      type: "SYNC_SUBMISSION_STATUS",
      protocolVersion: PROTOCOL_VERSION,
      requestId: payload.requestId,
      payload,
    },
    "EXTENSION_TIMEOUT",
    "Kairos extension timed out.",
    timeoutMs,
  );

  if (
    response.type !== "SYNC_SUBMISSION_STATUS_RESULT" ||
    response.payload.requestId !== payload.requestId
  ) {
    throw new ExtensionBridgeError("INVALID_RESULT", "Kairos extension returned an invalid response.");
  }

  return response.payload;
}
