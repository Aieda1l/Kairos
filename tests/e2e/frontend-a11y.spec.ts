import AxeBuilder from "@axe-core/playwright";
import {expect,test,type Page} from "@playwright/test";
import {readFile} from "node:fs/promises";
import {resolve} from "node:path";
import {accountRoutes,guestRoutes,publicRoutes,type FrontendRoute} from "./fixtures/frontend-routes";
import {prepareFixtureUser,waitForAppHydration} from "./helpers";

const viewportWidths=[375,1440] as const;
const wcagTags=["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] as const;

async function expectRouteHeading(page:Page,route:FrontendRoute){
  await expect(page.getByRole("heading",{name:route.heading,exact:true,level:1})).toBeVisible();
}

async function expectNoWcagViolations(page:Page){
  const results=await new AxeBuilder({page})
    .withTags([...wcagTags])
    // Turnstile owns its cross-origin frame. The app-owned label, status copy,
    // form controls and focus order around the challenge remain in this scan.
    .exclude('iframe[src*="challenges.cloudflare.com"]')
    .analyze();
  expect(results.violations).toEqual([]);
}

test.describe("audited route outcomes",()=>{
  test.describe.configure({timeout:90_000});
  test("renders every public entry and preserves the unknown-route status",async({page})=>{
    for(const route of publicRoutes){
      await page.goto(route.path);
      await expectRouteHeading(page,route);
      if(route.path==="/sign-in")await expect(page).toHaveTitle("Sign in to Kairos");
    }
    const missing=await page.goto("/route-that-does-not-exist");
    expect(missing?.status()).toBe(404);
    await expect(page.getByRole("heading",{name:"Page not found"})).toBeVisible();
  });

  test("protects every account entry, preserves return paths, then renders the fixture account",async({page,context})=>{
    for(const route of accountRoutes){
      await page.goto(route.path);
      await expect(page).toHaveURL(/\/sign-in\?/);
      expect(new URL(page.url()).searchParams.get("returnTo")).toBe(route.path);
      await expect(page.getByRole("heading",{name:"Sign in to Kairos"})).toBeVisible();
      await expect(page).toHaveTitle("Sign in to Kairos");
    }

    await prepareFixtureUser(context);
    for(const route of accountRoutes){
      await page.goto(route.path);
      await expectRouteHeading(page,route);
      const title=route.path==="/onboarding"?"Setup":route.heading;
      await expect(page).toHaveTitle(`${title} — Kairos Account`);
    }
  });

  test("renders every guest entry and keeps the guest root redirect",async({page})=>{
    for(const route of guestRoutes){
      await page.goto(route.path);
      await expectRouteHeading(page,route);
      if(route.path==="/guest")await expect(page).toHaveURL(/\/guest\/upcoming$/);
      const title=route.path==="/guest/sources"?"Sources":route.heading;
      await expect(page).toHaveTitle(`${title} — Kairos Guest`);
    }
  });

  test("keeps account route context and guest account entry visible at 320px",async({page,context})=>{
    await page.setViewportSize({width:320,height:812});
    await page.goto("/guest/calendar");
    const guestHeader=page.getByRole("banner");
    await expect(guestHeader.getByText("Guest mode",{exact:true})).toBeVisible();
    await expect(guestHeader.getByRole("link",{name:"Use an account"})).toBeInViewport();
    await expect(guestHeader.getByRole("button",{name:"Open navigation"})).toBeInViewport();

    await prepareFixtureUser(context);
    await page.goto("/assignments");
    const trigger=page.getByRole("button",{name:"Open navigation"});
    await expect(trigger).toBeInViewport();
    await expect(page.getByRole("banner").getByText("All Assignments",{exact:true})).toBeInViewport();
    await expect(trigger).toHaveAccessibleDescription("All Assignments");
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  });

  test("stacks timezone controls and recovery guidance at 375px",async({page,context})=>{
    await page.setViewportSize({width:375,height:812});
    await prepareFixtureUser(context);
    await page.goto("/settings");
    const timezone=page.getByLabel("Display timezone");
    const save=page.getByRole("button",{name:"Save timezone"});
    await expect(timezone).toBeVisible();
    await expect(save).toBeVisible();
    const [fieldBox,saveBox]=await Promise.all([timezone.boundingBox(),save.boundingBox()]);
    expect(saveBox!.y).toBeGreaterThan(fieldBox!.y+fieldBox!.height);
    expect(saveBox!.height).toBeLessThanOrEqual(48);

    const recovery=page.getByRole("status").filter({hasText:"No source is connected."});
    const message=recovery.getByText(/No source is connected/);
    const action=recovery.getByRole("link",{name:"Connect",exact:true});
    await expect(message).toBeVisible();
    await expect(action).toBeVisible();
    const [messageBox,actionBox]=await Promise.all([message.boundingBox(),action.boundingBox()]);
    expect(actionBox!.y).toBeGreaterThan(messageBox!.y+messageBox!.height);
  });
});

for(const width of viewportWidths){
  test.describe(`WCAG checks at ${width}px`,()=>{
    test.describe.configure({timeout:90_000});
    test.beforeEach(async({page})=>{
      await page.setViewportSize({width,height:width===375?812:900});
      await page.emulateMedia({reducedMotion:"reduce"});
    });

    test("public landing and account initiation",async({page})=>{
      await page.goto("/");
      await expectRouteHeading(page,publicRoutes[0]);
      await expectNoWcagViolations(page);

      await page.goto("/sign-in?error=AccessDenied");
      await expectRouteHeading(page,publicRoutes[1]);
      await expect(page.getByRole("alert").filter({hasText:"Sign-in could not be completed."})).toBeVisible();
      await expect(page.getByRole("button",{name:"Continue with Google"})).toBeVisible();
      await expect(page.getByRole("button",{name:"Continue with Microsoft"})).toBeVisible();
      await expectNoWcagViolations(page);
    });

    test("account navigation, forms, and shared assignment dialog",async({page,context})=>{
      await prepareFixtureUser(context);
      const connected=await context.request.post("/api/sources/canvas/connect",{
        data:{feedUrl:"https://canvas.uw.edu/feeds/calendars/kairos-e2e-fixture.ics?token=synthetic-working"},
      });
      expect(connected.ok()).toBe(true);

      await page.goto("/settings");
      await waitForAppHydration(page);
      await expectNoWcagViolations(page);

      await page.goto("/sources");
      await expectRouteHeading(page,accountRoutes[3]);
      await expectNoWcagViolations(page);

      await page.goto("/assignments");
      await waitForAppHydration(page);
      if(width===375){
        await page.getByRole("button",{name:"Open navigation"}).click();
        await expect(page.getByRole("dialog",{name:"Navigation"})).toBeVisible();
        await expectNoWcagViolations(page);
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog",{name:"Navigation"})).toBeHidden();
      }
      await page.getByRole("button",{name:"View Fixture Homework details"}).click();
      await expect(page.getByRole("dialog",{name:"Fixture Homework"})).toBeVisible();
      await expectNoWcagViolations(page);
    });

    test("guest source forms and clear-data confirmation",async({page})=>{
      await page.goto("/guest/sources");
      await expect(page.getByRole("heading",{name:"Connect your coursework"})).toBeVisible();
      await expectNoWcagViolations(page);

      await page.goto("/guest/settings");
      await page.getByRole("button",{name:"Clear guest data",exact:true}).click();
      await expect(page.getByRole("region",{name:"Clear guest data confirmation"})).toBeVisible();
      await expectNoWcagViolations(page);
    });
  });
}

test("checks the Firefox popup shell separately from website routes",async({page})=>{
  const markup=await readFile(resolve(process.cwd(),"extension/firefox/popup.html"),"utf8");
  await page.setViewportSize({width:320,height:420});
  await page.setContent(markup);
  await expect(page.getByText("Kairos Bridge",{exact:true})).toBeVisible();
  await expect(page.getByText("Checking Canvas…",{exact:true})).toBeVisible();
  await expect(page.getByText("Checking Gradescope…",{exact:true})).toBeVisible();
  await expectNoWcagViolations(page);
});
