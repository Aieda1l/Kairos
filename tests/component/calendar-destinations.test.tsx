// @vitest-environment jsdom
import {act,render,screen,waitFor,within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {beforeEach,describe,expect,it,vi} from "vitest";
import type {CalendarConnection} from "@/lib/calendar/types";

const state=vi.hoisted(()=>({
  connections:[] as CalendarConnection[],
  testIcloud:vi.fn(async()=>true),
  connectIcloud:vi.fn(async()=>true),
  startGoogle:vi.fn(async()=>undefined),
  startMicrosoft:vi.fn(async()=>undefined),
  syncConnection:vi.fn(async()=>undefined),
  syncAll:vi.fn(async()=>undefined),
  removeEvents:vi.fn(async()=>undefined),
  disconnect:vi.fn(async()=>undefined),
  phaseFor:vi.fn(()=> "idle"),
  messageFor:vi.fn(()=> ""),
}));

vi.mock("@/features/calendars/calendar-provider",()=>({
  useCalendarSync:()=>state,
}));

import {CalendarDestinations} from "@/features/sources/calendar-destinations";

function connection(provider:CalendarConnection["provider"],id:string):CalendarConnection{
  return {
    id,provider,label:provider,accountLabel:provider==="caldav"?"student@example.com":null,
    remoteCalendarId:"remote-"+id,remoteCalendarName:"Kairos",enabled:true,
    lastSyncStartedAt:null,lastSyncCompletedAt:"2026-10-06T00:00:00.000Z",
    lastSyncStatus:"success",lastErrorCode:null,
  };
}

beforeEach(()=>{
  state.connections.length=0;
  for(const fn of [state.testIcloud,state.connectIcloud,state.startGoogle,state.startMicrosoft,state.syncConnection,state.syncAll,state.removeEvents,state.disconnect])fn.mockClear();
  state.testIcloud.mockResolvedValue(true);
  state.connectIcloud.mockResolvedValue(true);
  state.phaseFor.mockReturnValue("idle");
  state.messageFor.mockReturnValue("");
  vi.stubGlobal("fetch",vi.fn(async(input:RequestInfo|URL,init?:RequestInit)=>{
    const url=String(input);
    if(url==="/api/settings/calendar"&&(init?.method??"GET")==="PUT"){
      const body=JSON.parse(String(init?.body??"{}"));
      return Response.json({hideSubmitted:body.hideSubmitted});
    }
    if(url==="/api/settings/calendar"){
      return Response.json({hideSubmitted:true});
    }
    return Response.json({});
  }));
});

describe("Calendar destinations",()=>{
  it('waits for the initial preference read before accepting edits',async()=>{
    let finishRead!:(response:Response)=>void;
    const pendingRead=new Promise<Response>(resolve=>{finishRead=resolve;});
    const request=vi.fn(async(_input:RequestInfo|URL,init?:RequestInit)=>
      init?.method==='PUT'?Response.json({hideSubmitted:false}):pendingRead);
    vi.stubGlobal('fetch',request);
    state.syncAll.mockRejectedValueOnce(new Error('Calendar synchronization unavailable.'));
    render(<CalendarDestinations/>);
    const checkbox=screen.getByRole('checkbox',{name:'Hide submitted assignments'});
    expect(checkbox).toBeDisabled();
    await userEvent.setup().click(checkbox);expect(request).toHaveBeenCalledOnce();
    await act(async()=>{finishRead(Response.json({hideSubmitted:true}));});
    expect(checkbox).toBeEnabled();
    await userEvent.setup().click(checkbox);
    expect(await screen.findByText(/preference saved.*synchronization/i)).toBeVisible();
    expect(checkbox).not.toBeChecked();
  });
  it('retains a saved calendar visibility preference when subsequent synchronization fails',async()=>{
    state.syncAll.mockRejectedValueOnce(new Error('Calendar synchronization unavailable.'));
    render(<CalendarDestinations/>);
    const checkbox=await screen.findByRole('checkbox',{name:/Hide submitted assignments/i});
    expect(checkbox).toBeChecked();await userEvent.setup().click(checkbox);
    expect(await screen.findByText(/preference saved.*synchronization/i)).toBeVisible();
    expect(checkbox).not.toBeChecked();
    expect(state.syncAll).toHaveBeenCalledOnce();
  });
  it('saves wizard progress before OAuth and prevents departure if that save fails',async()=>{
    const events:string[]=[];
    const beforeOAuth=vi.fn(async()=>{events.push('save');});
    state.startGoogle.mockImplementationOnce(async()=>{events.push('start');});
    const view=render(<CalendarDestinations beforeOAuth={beforeOAuth} returnTo="/onboarding"/>);
    await userEvent.setup().click(screen.getByRole('button',{name:'Connect Google Calendar'}));
    expect(events).toEqual(['save','start']);expect(state.startGoogle).toHaveBeenCalledWith(undefined,'/onboarding');
    view.unmount();state.startMicrosoft.mockClear();
    render(<CalendarDestinations beforeOAuth={async()=>{throw new Error('conflict');}} returnTo="/onboarding"/>);
    await userEvent.setup().click(screen.getByRole('button',{name:'Connect Microsoft Calendar'}));
    expect(await screen.findByText(/progress could not be saved/)).toBeVisible();expect(state.startMicrosoft).not.toHaveBeenCalled();
  });
  it("separates destinations from assignment sources and explains provider permissions",async()=>{
    render(<CalendarDestinations/>);
    expect(screen.getByRole("heading",{name:"Calendar destinations"})).toBeVisible();
    expect(screen.getByText(/Sources bring assignments into Kairos\. Calendar destinations publish Kairos deadlines/i)).toBeVisible();
    expect(screen.getByRole("heading",{name:"Google Calendar"})).toBeVisible();
    expect(screen.getByText(/calendar Kairos creates/i)).toBeVisible();
    expect(screen.getByRole("heading",{name:"Outlook \/ Microsoft 365"})).toBeVisible();
    expect(screen.getByText(/Calendars\.ReadWrite/)).toBeVisible();
    expect(screen.getByRole("heading",{name:"Apple iCloud Calendar"})).toBeVisible();
    expect(screen.getByText(/Use an Apple app-specific password/i)).toBeVisible();
    await waitFor(()=>expect(screen.getByRole('checkbox',{name:'Hide submitted assignments'})).toBeEnabled());
  });

  it("hides submitted assignments by default and resynchronizes when the preference changes",async()=>{
    const user=userEvent.setup();
    render(<CalendarDestinations/>);
    const checkbox=await screen.findByRole("checkbox",{name:"Hide submitted assignments"});
    expect(checkbox).toBeChecked();

    await user.click(checkbox);

    expect(checkbox).not.toBeChecked();
    expect(fetch).toHaveBeenCalledWith("/api/settings/calendar",expect.objectContaining({
      method:"PUT",
      body:JSON.stringify({hideSubmitted:false}),
    }));
    expect(state.syncAll).toHaveBeenCalledTimes(1);
  });

  it("uses a password field for iCloud and clears the secret after connect",async()=>{
    const user=userEvent.setup();
    render(<CalendarDestinations/>);
    const username=screen.getByLabelText("Apple Account email");
    const secret=screen.getByLabelText("Apple app-specific password") as HTMLInputElement;
    expect(secret.type).toBe("password");
    await user.type(username,"student@example.com");
    await user.type(secret,"fixture-app-password-never-echo");
    await user.click(screen.getByRole("button",{name:"Test iCloud"}));
    expect(state.testIcloud).toHaveBeenCalledWith("student@example.com","fixture-app-password-never-echo");
    await user.click(screen.getByRole("button",{name:"Connect iCloud"}));
    expect(state.connectIcloud).toHaveBeenCalledWith("student@example.com","fixture-app-password-never-echo");
    expect(secret.value).toBe("");
    expect(document.body.textContent).not.toContain("fixture-app-password-never-echo");
  });

  it("keeps the last success visible beside a failed synchronization",async()=>{
    state.connections.push({...connection("google","google-1"),lastSyncStatus:"error"});
    state.messageFor.mockReturnValue("Google Calendar could not be synchronized.");
    render(<CalendarDestinations/>);
    const section=screen.getByRole("region",{name:"Google Calendar"});
    expect(within(section).getByText("Sync failed")).toBeVisible();
    expect(within(section).getByText(/Last successful/)).toBeVisible();
    expect(within(section).getByText(/could not be synchronized/)).toBeVisible();
    await waitFor(()=>expect(screen.getByRole("checkbox",{name:"Hide submitted assignments"})).toBeEnabled());
  });

  it("shows partial sync as soon as each provider reports its outcome",async()=>{
    for(const provider of ["google","microsoft","caldav"] as const){
      state.connections.push({...connection(provider,provider),lastSyncStatus:"partial"});
    }
    state.phaseFor.mockReturnValue("error");
    state.messageFor.mockReturnValue("Some events could not be synchronized.");
    render(<CalendarDestinations/>);
    for(const heading of ["Google Calendar","Outlook / Microsoft 365","Apple iCloud Calendar"]){
      const section=within(screen.getByRole("region",{name:heading}));
      expect(section.getByText("Partial sync")).toBeVisible();
      expect(section.getByText("Some events could not be synchronized.")).toBeVisible();
    }
    await waitFor(()=>expect(screen.getByRole("checkbox",{name:"Hide submitted assignments"})).toBeEnabled());
  });

  it("exposes separate actions in each named provider section",async()=>{
    state.connections.push(connection("google","google-1"),connection("microsoft","microsoft-1"),connection("caldav","caldav-1"));
    render(<CalendarDestinations/>);
    for(const [heading,provider] of [["Google Calendar","Google Calendar"],["Outlook / Microsoft 365","Microsoft Calendar"],["Apple iCloud Calendar","Apple iCloud Calendar"]]){
      const section=screen.getByRole("region",{name:heading});
      expect(within(section).getByRole("button",{name:`Remove generated ${provider} events`})).toBeVisible();
      expect(within(section).getByRole("button",{name:`Disconnect ${provider}`})).toBeVisible();
    }
    expect(document.getElementById("calendar-destinations")).toBeInTheDocument();
    await waitFor(()=>expect(screen.getByRole("checkbox",{name:"Hide submitted assignments"})).toBeEnabled());
  });

  it("shows connected health and keeps removal separate from disconnect",async()=>{
    state.connections.push(connection("google","google-1"));
    const user=userEvent.setup();
    render(<CalendarDestinations/>);
    expect(screen.getByText("Kairos")).toBeVisible();
    expect(screen.getByText(/Last successful/i)).toBeVisible();
    await user.click(screen.getByRole("button",{name:"Sync Google Calendar"}));
    expect(state.syncConnection).toHaveBeenCalledWith("google-1");
    await user.click(screen.getByRole("button",{name:"Remove generated Google Calendar events"}));
    expect(state.removeEvents).toHaveBeenCalledWith("google-1");
    await user.click(screen.getByRole("button",{name:"Disconnect Google Calendar"}));
    expect(state.disconnect).toHaveBeenCalledWith("google-1");
  });
});
