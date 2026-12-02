import {expect,test,type Page,type TestInfo} from "@playwright/test";
import {accountRoutes,guestRoutes,publicRoutes,type FrontendRoute} from "./fixtures/frontend-routes";
import {prepareFixtureUser,waitForAppHydration} from "./helpers";

const matrixWidths=[375,768,1440] as const;
const comparisonWidths=[375,1440] as const;
test.use({locale:"en-US",timezoneId:"America/Los_Angeles"});

const visualRegression=process.env.KAIROS_VISUAL_REGRESSION==="1";
const visualSnapshotPath=process.env.KAIROS_VISUAL_SNAPSHOT_DIR?.trim();
const visualEnvironment=process.env.KAIROS_VISUAL_ENVIRONMENT?.trim();

function routeName(path:string){
  return path==="/"?"home":path.slice(1).replaceAll("/","-");
}

async function installDeterministicBrowser(page:Page,theme:"light"|"dark"){
  await page.addInitScript(selectedTheme=>localStorage.setItem("theme",selectedTheme),theme);
  await page.emulateMedia({colorScheme:theme,reducedMotion:"reduce"});
}

async function settleVisuals(page:Page){
  await page.addStyleTag({content:"*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}"});
  await page.evaluate(async()=>{await document.fonts.ready;});
}

async function expectRouteHeading(page:Page,route:FrontendRoute){
  await expect(page.getByRole("heading",{name:route.heading,exact:true,level:1})).toBeVisible();
}

async function captureRoute(page:Page,testInfo:TestInfo,route:FrontendRoute,width:number,theme:"light"|"dark"){
  await page.goto(route.path);
  await expectRouteHeading(page,route);
  await settleVisuals(page);
  await page.screenshot({
    path:testInfo.outputPath(`${theme}-${width}-${routeName(route.path)}.png`),
    fullPage:true,
    animations:"disabled",
    caret:"hide",
  });
}

async function connectPopulatedCanvas(page:Page,dueAt?:string){
  const response=await page.context().request.post("/api/sources/canvas/connect",{
    data:{feedUrl:"https://canvas.uw.edu/feeds/calendars/kairos-e2e-fixture.ics?token=synthetic-working"},
  });
  expect(response.ok()).toBe(true);
  if(dueAt){
    const updated=await page.context().request.post("/api/test-fixtures/assignment-due-date",{data:{dueAt}});
    expect(updated.ok()).toBe(true);
  }
}

async function openOctober2026(page:Page){
  for(let attempt=0;attempt<24;attempt+=1){
    if(await page.getByRole("heading",{name:"October 2026",exact:true}).isVisible())return;
    await page.getByRole("button",{name:"Previous month"}).click();
  }
  throw new Error("October 2026 was not reachable within 24 previous-month actions.");
}

test.describe("audited route capture matrix",()=>{
  test.describe.configure({timeout:120_000});
  for(const width of matrixWidths){
    test(`captures all 18 audited entries at ${width}px`,async({browserName,page,context},testInfo)=>{
      test.skip(browserName!=="chromium","The review matrix is captured once in Chromium; behavior still runs in both projects.");
      await page.setViewportSize({width,height:width===375?812:900});
      await installDeterministicBrowser(page,"light");

      for(const route of publicRoutes)await captureRoute(page,testInfo,route,width,"light");
      await prepareFixtureUser(context);
      for(const route of accountRoutes)await captureRoute(page,testInfo,route,width,"light");
      await context.clearCookies();
      for(const route of guestRoutes)await captureRoute(page,testInfo,route,width,"light");
    });
  }

  for(const width of comparisonWidths){
    test(`captures representative dark states at ${width}px`,async({browserName,page,context},testInfo)=>{
      test.skip(browserName!=="chromium","The review matrix is captured once in Chromium.");
      await page.setViewportSize({width,height:width===375?812:900});
      await installDeterministicBrowser(page,"dark");

      await captureRoute(page,testInfo,publicRoutes[0],width,"dark");
      await prepareFixtureUser(context);
      await connectPopulatedCanvas(page,"2020-10-09T06:59:00.000Z");
      await captureRoute(page,testInfo,accountRoutes[0],width,"dark");
      await context.clearCookies();
      await captureRoute(page,testInfo,guestRoutes[5],width,"dark");
    });
  }
});

test.describe("pinned host pixel comparisons",()=>{
  test.skip(!visualRegression||!visualSnapshotPath||!visualEnvironment,"Set KAIROS_VISUAL_REGRESSION=1 plus KAIROS_VISUAL_SNAPSHOT_DIR and KAIROS_VISUAL_ENVIRONMENT on the pinned screenshot host.");
  test.beforeEach(async({},testInfo)=>{
    testInfo.annotations.push({type:"visual-environment",description:visualEnvironment!});
    testInfo.annotations.push({type:"visual-snapshot-path",description:visualSnapshotPath!});
  });

  for(const width of comparisonWidths){
    test(`compares Landing at ${width}px`,async({browserName,page})=>{
      test.skip(browserName!=="chromium","Pixel baselines are pinned to the declared Chromium host.");
      await page.setViewportSize({width,height:width===375?812:900});
      await installDeterministicBrowser(page,"light");
      await page.goto("/");
      await expectRouteHeading(page,publicRoutes[0]);
      await settleVisuals(page);
      await expect(page).toHaveScreenshot(`landing-${width}.png`,{fullPage:true});
    });

    test(`compares populated Upcoming at ${width}px`,async({browserName,page,context})=>{
      test.skip(browserName!=="chromium","Pixel baselines are pinned to the declared Chromium host.");
      await page.setViewportSize({width,height:width===375?812:900});
      await installDeterministicBrowser(page,"light");
      await prepareFixtureUser(context);
      // The real browser and server clocks agree, and the fixed due date keeps this row in Overdue.
      await connectPopulatedCanvas(page,"2020-10-09T06:59:00.000Z");
      await page.goto("/upcoming");
      await waitForAppHydration(page);
      await expect(page.getByText("Fixture Homework").first()).toBeVisible();
      await settleVisuals(page);
      await expect(page).toHaveScreenshot(`upcoming-populated-${width}.png`,{fullPage:true});
    });
  }

  test("compares the narrow Calendar agenda",async({browserName,page,context})=>{
    test.skip(browserName!=="chromium","Pixel baselines are pinned to the declared Chromium host.");
    await page.setViewportSize({width:375,height:812});
    await installDeterministicBrowser(page,"light");
    await prepareFixtureUser(context);
    await connectPopulatedCanvas(page);
    await page.goto("/calendar");
    await waitForAppHydration(page);
    await openOctober2026(page);
    await expect(page.getByRole("region",{name:"Month agenda"}).getByText("Fixture Homework")).toBeVisible();
    await settleVisuals(page);
    await expect(page).toHaveScreenshot("calendar-agenda-375.png",{fullPage:true});
  });
});
