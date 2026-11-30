import { z } from "zod";
import {
  PROTOCOL_VERSION,
  canvasBatchResultV1Schema,
  submissionSyncRequestV1Schema,
} from "./submission-status";

const publicBase={
  source:z.literal("kairos-page"),
  protocolVersion:z.literal(PROTOCOL_VERSION),
  requestId:z.string().uuid(),
};

export const canvasBackgroundBridgeRequestV1Schema=z.union([
  z.object({...publicBase,type:z.literal("CANVAS_BACKGROUND_PROBE")}).strict(),
  z.object({...publicBase,type:z.literal("CANVAS_BACKGROUND_START"),payload:submissionSyncRequestV1Schema.refine(value=>value.assignments.length<=25)}).strict(),
  z.object({...publicBase,type:z.literal("CANVAS_BACKGROUND_READ")}).strict(),
  z.object({...publicBase,type:z.literal("CANVAS_BACKGROUND_ACK")}).strict(),
]);

const responseBase={
  source:z.literal("kairos-extension"),
  protocolVersion:z.literal(PROTOCOL_VERSION),
  requestId:z.string().uuid(),
};

export const canvasBackgroundBridgeResponseV1Schema=z.union([
  z.object({...responseBase,type:z.literal("CANVAS_BACKGROUND_CAPABILITY"),supported:z.boolean()}).strict(),
  z.object({...responseBase,type:z.literal("CANVAS_BACKGROUND_STATE"),status:z.literal("pending")}).strict(),
  z.object({...responseBase,type:z.literal("CANVAS_BACKGROUND_STATE"),status:z.literal("missing")}).strict(),
  z.object({...responseBase,type:z.literal("CANVAS_BACKGROUND_STATE"),status:z.literal("complete"),payload:canvasBatchResultV1Schema}).strict(),
]);

const internalBase={
  source:z.literal("kairos-extension-internal"),
  protocolVersion:z.literal(PROTOCOL_VERSION),
  requestId:z.string().uuid(),
};

export const canvasBackgroundInternalRequestV1Schema=z.union([
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_PROBE")}).strict(),
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_START"),payload:submissionSyncRequestV1Schema.refine(value=>value.assignments.length<=25)}).strict(),
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_READ")}).strict(),
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_ACK")}).strict(),
]);

export const canvasBackgroundInternalResponseV1Schema=z.union([
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_CAPABILITY"),supported:z.boolean()}).strict(),
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_STATE"),status:z.literal("pending")}).strict(),
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_STATE"),status:z.literal("missing")}).strict(),
  z.object({...internalBase,type:z.literal("CANVAS_BACKGROUND_STATE"),status:z.literal("complete"),payload:canvasBatchResultV1Schema}).strict(),
]);

export type CanvasBackgroundBridgeRequestV1=z.infer<typeof canvasBackgroundBridgeRequestV1Schema>;
export type CanvasBackgroundBridgeResponseV1=z.infer<typeof canvasBackgroundBridgeResponseV1Schema>;
export type CanvasBackgroundInternalRequestV1=z.infer<typeof canvasBackgroundInternalRequestV1Schema>;
export type CanvasBackgroundInternalResponseV1=z.infer<typeof canvasBackgroundInternalResponseV1Schema>;
