// @vitest-environment jsdom
import type {ComponentType} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {cleanup,render,screen,within} from "@testing-library/react";
import {afterEach,expect,it,vi} from "vitest";
vi.mock("@/lib/guest/server/feature",()=>({getGuestEnabled:async()=>false}));
import HomePage from "@/app/page";
import PrivacyPage from "@/app/privacy/page";
import TermsPage from "@/app/terms/page";

// Discover new routes without turning a missing page into an import error in RED.
const newPages=import.meta.glob<{default:ComponentType}>("../../src/app/{support,security}/page.tsx");
async function publicPage(name:"support"|"security"){
  const load=newPages[`../../src/app/${name}/page.tsx`];
  expect(load,`/${name} must have an anonymous public page`).toBeDefined();
  return (await load()).default;
}
afterEach(cleanup);

it("public_pages_explain_UW_first_open_identity_optional_calendar",async()=>{
  render(await HomePage());
  expect(screen.getByRole("heading",{level:1,name:/See what.s due/i})).toBeInTheDocument();
  expect(screen.getByText(/assignment dashboard/i)).toHaveTextContent(/Canvas.*Gradescope.*Ed/i);
  expect(screen.getByText(/UW-first/i)).toHaveTextContent(/Google.*Microsoft/i);
  expect(screen.getByText(/calendar connections are optional/i)).toHaveTextContent(/separate.*sign-in/i);
  for(const link of screen.getAllByRole("link",{name:/^sign in/i})){
    expect(link).toHaveAttribute("href","/sign-in?returnTo=/upcoming");
  }
  expect(screen.getByRole("link",{name:/Mozilla Add-ons/i})).toHaveAttribute("href","https://addons.mozilla.org/en-US/firefox/addon/kairos-bridge/");
  expect(screen.getByRole("link",{name:"Chrome Web Store"})).toHaveAttribute("href","https://chromewebstore.google.com/detail/kairos-bridge/cmpgedbkjlmjkoakomfcfmflcaeikege");
  const navigation=screen.getByRole("navigation",{name:"Legal and contact"});
  for(const [label,path] of [["Privacy","/privacy"],["Terms","/terms"],["Support","/support"],["Security","/security"]]){
    expect(within(navigation).getByRole("link",{name:label})).toHaveAttribute("href",path);
  }
});

it("policy_describes_identity_data_without_identity_tokens",()=>{
  const {container}=render(<PrivacyPage/>);
  const text=container.textContent!;
  expect(text).toMatch(/name, email.*profile image.*provider.*account.*session/i);
  expect(text).toMatch(/does not persist.*identity.*access.*refresh.*ID tokens/i);
  expect(text).toMatch(/calendar\.app\.created/);
  expect(text).toMatch(/Calendars\.ReadWrite/);
  expect(text).toMatch(/encrypted.*refresh tokens/i);
  expect(text).toMatch(/course.*assignment.*grade/i);
  expect(screen.getByRole("link",{name:/Google API Services User Data Policy/i})).toHaveAttribute("href","https://developers.google.com/terms/api-services-user-data-policy");
  expect(text).not.toMatch(/notice describes the hosted foundation during development/i);
});

it("policy_explains_extension_data_and_deletion_limits",()=>{
  const {container}=render(<PrivacyPage/>);
  const text=container.textContent!;
  expect(text).toMatch(/websiteContent.*browsingActivity/);
  const bridge=screen.getByRole("region",{name:/Firefox bridge:/i});
  expect(bridge.textContent).toMatch(/published.*0\.4\.0/i);
  expect(within(bridge).getByRole("link",{name:"published on Mozilla Add-ons"})).toHaveAttribute("href","https://addons.mozilla.org/en-US/firefox/addon/kairos-bridge/");
  const chromium=screen.getByRole("region",{name:"Chromium bridge for Canvas and Gradescope"});
  expect(within(chromium).getByRole("link",{name:"Chrome Web Store"})).toHaveAttribute("href","https://chromewebstore.google.com/detail/kairos-bridge/cmpgedbkjlmjkoakomfcfmflcaeikege");
  expect(chromium.textContent).toMatch(/canvas\.uw\.edu, www\.gradescope\.com, and mykairos\.me/);
  expect(chromium.textContent).toMatch(/tab presence.*normalized submission states.*Gradescope results.*published grades/);
  expect(chromium.textContent).toMatch(/Hosted mode saves results to your Kairos account.*Guest mode saves results in your browser/);
  expect(text).toMatch(/earlier development builds.*installed.*version.*compatibility/i);
  expect(text).toMatch(/not-shared/);
  expect(text).toMatch(/local.*popup.*installed version/i);
  expect(text).toMatch(/diagnostic.*HTTP.*DOM/i);
  expect(text).toMatch(/does not.*automatically.*remote.*events.*revoke.*consent/i);
  expect(text).toMatch(/Time Travel.*7 days.*30 days/i);
  expect(text).toMatch(/persistent.*logs.*disabled/i);
  expect(text).toMatch(/Sign-in may require a Cloudflare Turnstile check/i);
  expect(text).toMatch(/Reading saved coursework and signing out do not require this challenge/i);
  expect(screen.getByRole("link",{name:/Google account connections/i})).toHaveAttribute("href","https://myaccount.google.com/connections");
});

it("retains public document section anchors",async()=>{
  const SupportPage=await publicPage("support");
  const SecurityPage=await publicPage("security");
  for(const [page,ids] of [
    [<PrivacyPage key="privacy"/>,["privacy-purpose","privacy-guest","privacy-account","privacy-credentials","privacy-firefox","privacy-chromium","privacy-calendars","privacy-processors","privacy-retention","privacy-delete","privacy-changes"]],
    [<SupportPage key="support"/>,["support-guest","support-details","support-access","support-data"]],
    [<SecurityPage key="security"/>,["security-report","security-revoke","security-status"]],
  ] as const){
    const {container,unmount}=render(page);
    for(const id of ids)expect(container.querySelector(`#${id}`),id).not.toBeNull();
    unmount();
  }
});

it("security_page_discourages_credentials_in_public_issues",async()=>{
  const SecurityPage=await publicPage("security");
  const {container}=render(<SecurityPage/>);
  expect(screen.getByRole("heading",{name:"Security"})).toBeInTheDocument();
  expect(screen.getByRole("link",{name:"security@mykairos.me"})).toHaveAttribute("href","mailto:security@mykairos.me");
  expect(container.textContent).toMatch(/do not post.*credentials.*public issues/i);
  expect(container.textContent).toMatch(/feed URLs.*tokens.*cookies/i);
  expect(container.textContent).toMatch(/delivery.*confirmed/i);
});

it("contact_links_never_publish_personal_destination",async()=>{
  const SupportPage=await publicPage("support");
  const SecurityPage=await publicPage("security");
  for(const element of [await HomePage(),<PrivacyPage key="privacy"/>,<TermsPage key="terms"/>,<SupportPage key="support"/>,<SecurityPage key="security"/>]){
    const {container,unmount}=render(element);
    const mailLinks=Array.from(container.querySelectorAll<HTMLAnchorElement>('a[href^="mailto:"]'));
    for(const link of mailLinks){
      expect(["mailto:support@mykairos.me","mailto:security@mykairos.me"]).toContain(link.getAttribute("href"));
    }
    const publishedEmails=container.textContent!.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)??[];
    for(const email of publishedEmails)expect(["support@mykairos.me","security@mykairos.me"]).toContain(email);
    unmount();
  }
  render(<SupportPage/>);
  expect(screen.getByRole("link",{name:"support@mykairos.me"})).toHaveAttribute("href","mailto:support@mykairos.me");
  expect(screen.getByText(/routing.*active/i)).toHaveTextContent(/delivery.*confirmed/i);
});

it("public_routes_render_information_without_session_or_client_javascript",async()=>{
  const SupportPage=await publicPage("support");
  const SecurityPage=await publicPage("security");
  for(const [element,title] of [[await HomePage(),/See what.s due/i],[<PrivacyPage key="privacy"/>,"Privacy"],[<TermsPage key="terms"/>,"Terms"],[<SupportPage key="support"/>,"Support"],[<SecurityPage key="security"/>,"Security"]] as const){
    const html=renderToStaticMarkup(element);
    const document=new DOMParser().parseFromString(html,"text/html");
    expect(document.querySelector("main h1")?.textContent).toMatch(title);
    expect(document.querySelector("main")?.textContent!.length).toBeGreaterThan(300);
    expect(document.querySelector('a[href="/privacy"]')).not.toBeNull();
    expect(document.querySelector('a[href="/support"]')).not.toBeNull();
    expect(document.querySelector("form")).toBeNull();
  }
});
