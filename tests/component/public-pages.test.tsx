// @vitest-environment jsdom
import {render,screen,within} from "@testing-library/react";
import {expect,it,vi} from "vitest";
const {getGuestEnabled}=vi.hoisted(()=>({getGuestEnabled:vi.fn(async()=>false)}));
vi.mock("@/lib/guest/server/feature",()=>({getGuestEnabled}));
import HomePage from "@/app/page";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";
import SupportPage from "@/app/support/page";
import SecurityPage from "@/app/security/page";

it("distinguishes guest local storage, transient processing, private backups and hosted persistence",()=>{
  const {rerender}=render(<PrivacyPage/>);
  expect(screen.getByRole("region",{name:"Guest mode, when available"})).toBeVisible();
  expect(screen.getByText(/plaintext.*browser profile/i)).toBeVisible();
  expect(screen.getByText(/transient.*Canvas.*Ed/i)).toBeVisible();
  expect(screen.getByText(/anonymous.*HMAC/i)).toBeVisible();
  expect(screen.getByText(/AES-GCM/)).toBeVisible();
  rerender(<TermsPage/>);expect(screen.getByText(/no server restore/i)).toBeVisible();
  rerender(<SupportPage/>);expect(screen.getByText(/backups.*private coursework.*grades/i)).toBeVisible();
});

it("renders the public homepage without requiring a session",async()=>{
  render(await HomePage());
  expect(screen.getByRole("heading",{level:1,name:/See what.s due/i})).toBeInTheDocument();
  expect(screen.getByText(/not affiliated with or endorsed by the University of Washington/i)).toBeInTheDocument();
  expect(screen.getByRole("link",{name:/open kairos/i})).toHaveAttribute("href","/upcoming");
});

it("provides section links for the mobile layout",async()=>{
  render(await HomePage());
  const navigation=screen.getByRole("navigation",{name:"Explore Kairos",hidden:true});
  expect(within(navigation).getByRole("link",{name:"How it works",hidden:true})).toHaveAttribute("href","#how-it-works");
  expect(within(navigation).getByRole("link",{name:"Sources",hidden:true})).toHaveAttribute("href","#sources");
});

it("shows a labeled sample with readable coursework and no interactive controls",async()=>{
  render(await HomePage());
  const sample=screen.getByRole("region",{name:/sample dashboard/i});
  for(const source of ["Canvas","Gradescope","Ed"]){
    expect(within(sample).getByText(source)).toBeVisible();
  }
  expect(sample.querySelector('a[href],button,input,select,textarea,summary,[contenteditable="true"],[tabindex]:not([tabindex="-1"]),[role="button"],[role="link"]')).toBeNull();
});

it("shows guest entry only when available",async()=>{
  const {container,rerender}=render(await HomePage());
  expect(container.querySelector('a[href="/guest/upcoming"]')).toBeNull();
  getGuestEnabled.mockResolvedValueOnce(true);
  rerender(await HomePage());
  const guestLinks=screen.getAllByRole("link",{name:/try without an account|explore guest mode/i});
  expect(guestLinks).toHaveLength(2);
  expect(screen.getByRole("link",{name:"Try without an account"})).toBeInTheDocument();
  for(const link of guestLinks){
    expect(link).toHaveAttribute("href","/guest/upcoming");
  }
});

it("renders privacy and terms pages while signed out",()=>{
  const {rerender}=render(<PrivacyPage/>);
  expect(screen.getByRole("heading",{name:"Privacy"})).toBeInTheDocument();
  rerender(<TermsPage/>);
  expect(screen.getByRole("heading",{name:"Terms"})).toBeInTheDocument();
});

it.each([
  ["Privacy", <PrivacyPage key="privacy"/>],
  ["Terms", <TermsPage key="terms"/>],
  ["Support", <SupportPage key="support"/>],
  ["Security", <SecurityPage key="security"/>],
] as const)("renders %s in the shared public reading layout",(title,page)=>{
  render(page);
  const main=screen.getByRole("main");
  expect(within(main).getByRole("link",{name:"Kairos home"})).toHaveAttribute("href","/");
  expect(within(main).getByRole("heading",{level:1,name:title})).toBeVisible();
  const footer=screen.getByRole("contentinfo");
  expect(within(footer).getByRole("navigation",{name:"Legal and contact"})).toBeVisible();
});
