// @vitest-environment jsdom
import {render,screen} from "@testing-library/react";import {expect,it} from "vitest";import {SourceStatus} from "@/features/sources/source-status";
const base={id:"1",kind:"canvas" as const,label:"Canvas",enabled:true,lastSyncStartedAt:null,lastSyncCompletedAt:"2026-10-03T20:00:00Z"};
it("shows successful sync status with text",()=>{render(<SourceStatus connection={{...base,lastSyncStatus:"success",lastErrorCode:null}}/>);expect(screen.getByText(/Connected/)).toBeInTheDocument();expect(screen.getByText(/Last successful sync/)).toBeInTheDocument();});
it("keeps partial parse warnings visible after navigation",()=>{render(<SourceStatus connection={{...base,lastSyncStatus:"success",lastErrorCode:"PARTIAL_PARSE"}}/>);expect(screen.getByText(/Synced with warnings/)).toBeInTheDocument();});

it("keeps partial sync warnings visible after navigation",()=>{render(<SourceStatus connection={{...base,lastSyncStatus:"success",lastErrorCode:"PARTIAL_SYNC"}}/>);expect(screen.getByText(/Synced with warnings/)).toBeInTheDocument();});

it.each([
  {lastSyncStatus:"error",lastErrorCode:"SERVICE_UNAVAILABLE",label:"Latest sync needs attention"},
  {lastSyncStatus:"success",lastErrorCode:"PARTIAL_PARSE",label:"Synced with warnings"},
] as const)("shows the previous Canvas success alongside the $lastErrorCode attempt",({lastSyncStatus,lastErrorCode,label})=>{
  const lastSyncStartedAt="2026-10-05T18:00:00Z";
  render(<SourceStatus connection={{...base,lastSyncStartedAt,lastSyncStatus,lastErrorCode}}/>);
  expect(screen.getByText(`Last successful sync ${new Date(base.lastSyncCompletedAt).toLocaleString()}`)).toBeVisible();
  expect(screen.getByText(`Last attempted sync ${new Date(lastSyncStartedAt).toLocaleString()}`)).toBeVisible();
  expect(screen.getByText(label)).toBeVisible();
});
