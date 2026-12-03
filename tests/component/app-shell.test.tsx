// @vitest-environment jsdom
import {render,screen} from "@testing-library/react";import userEvent from "@testing-library/user-event";import {expect,it} from "vitest";import {AppSidebar} from "@/components/app-sidebar";
import {MobileNav} from "@/components/mobile-nav";
it("brands the dashboard as Kairos and exposes all primary destinations",async()=>{const user=userEvent.setup();render(<AppSidebar/>);expect(screen.getByText("Kairos")).toBeInTheDocument();for(const label of ["Upcoming","Calendar","All Assignments","Sources","Settings"])expect(screen.getByRole("link",{name:label})).toBeInTheDocument();const toggle=screen.getByRole("button",{name:"Collapse sidebar"});await user.click(toggle);expect(screen.getByRole("button",{name:"Expand sidebar"})).toBeInTheDocument();});
it("keeps the desktop sidebar anchored to the viewport while content scrolls",()=>{const{container}=render(<AppSidebar/>);const sidebar=container.querySelector("aside");expect(sidebar).toHaveClass("lg:sticky","lg:top-0","lg:h-screen","lg:overflow-y-auto");});
it("keeps sign out accessible when the desktop sidebar is expanded or collapsed",async()=>{
  const user=userEvent.setup();
  render(<AppSidebar/>);
  expect(screen.getByRole("button",{name:"Sign out"})).toBeInTheDocument();
  await user.click(screen.getByRole("button",{name:"Collapse sidebar"}));
  expect(screen.getByRole("button",{name:"Sign out"})).toBeInTheDocument();
});
it("offers sign out in the mobile navigation menu",async()=>{
  const user=userEvent.setup();
  render(<MobileNav/>);
  await user.click(screen.getByRole("button",{name:"Open navigation"}));
  expect(screen.getByRole("button",{name:"Sign out"})).toBeInTheDocument();
});
it("shows the current route on the mobile navigation trigger",()=>{
  render(<MobileNav/>);
  const trigger=screen.getByRole("button",{name:"Open navigation"});
  expect(screen.getByText("Calendar",{exact:true})).toBeVisible();
  expect(trigger).toHaveAccessibleDescription("Calendar");
});
import {vi} from "vitest";
import {AppShell} from "@/components/app-shell";
vi.mock("next/navigation",()=>({usePathname:()=>"/calendar"}));
it("marks the current route and exposes a focusable skip target",()=>{
  render(<AppShell><p>Content</p></AppShell>);
  expect(screen.getByRole("link",{name:"Calendar"})).toHaveAttribute("aria-current","page");
  expect(screen.getByRole("link",{name:"Skip to content"})).toHaveAttribute("href","#main-content");
  expect(screen.getByRole("main")).toHaveAttribute("tabindex","-1");
});
