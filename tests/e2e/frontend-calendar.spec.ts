import {expect,test,type Page} from "@playwright/test";
import {prepareFixtureUser,waitForAppHydration} from "./helpers";

async function openOctober2026(page:Page){
  for(let attempt=0;attempt<24;attempt+=1){
    if(await page.getByRole("heading",{name:"October 2026",exact:true}).isVisible())return;
    await page.getByRole("button",{name:"Previous month"}).click();
  }
  throw new Error("October 2026 was not reachable within 24 previous-month actions.");
}

test.beforeEach(async({context})=>{
  await prepareFixtureUser(context);
  const response=await context.request.post("/api/sources/canvas/connect",{
    data:{
      feedUrl:"https://canvas.uw.edu/feeds/calendars/kairos-e2e-fixture.ics?token=synthetic-working",
    },
  });
  expect(response.ok()).toBeTruthy();
});

test("narrow calendar filters dates and opens details",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto("/calendar");
  await waitForAppHydration(page);
  await openOctober2026(page);

  const agenda=page.getByRole("region",{name:"Month agenda"});
  const assignment=agenda.getByRole("button",{name:"Fixture Homework"});
  await expect(assignment).toBeVisible();
  await expect(assignment).toContainText("Canvas");
  await expect(assignment).toContainText("CSE 999");
  await expect(assignment).toContainText("11:59 PM");
  await expect(page.getByRole("button",{name:"October 8, 2026, 1 assignment"})).toBeVisible();

  await page.getByRole("button",{name:"October 1, 2026"}).click();
  await expect(agenda.getByText("No deadlines on this date.")).toBeVisible();
  await agenda.getByRole("button",{name:"All dates"}).click();
  await assignment.click();
  await expect(page.getByRole("dialog",{name:"Fixture Homework"})).toBeVisible();
  await page.getByRole("button",{name:"Close dialog"}).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
});

test("wide calendar navigates months and supports keyboard details",async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/calendar");
  await waitForAppHydration(page);
  await openOctober2026(page);

  const assignment=page.getByRole("button",{
    name:/View Fixture Homework due .*Status unavailable/,
  });
  await expect(assignment).toBeVisible();
  await assignment.press("Enter");
  await expect(page.getByRole("dialog",{name:"Fixture Homework"})).toBeVisible();
  await page.getByRole("button",{name:"Close dialog"}).click();

  await page.getByRole("button",{name:"Next month"}).click();
  await expect(page.getByRole("heading",{name:"November 2026"})).toBeVisible();
  await expect(page.getByRole("paragraph").filter({hasText:/^No deadlines this month\.$/})).toBeVisible();
  await page.getByRole("button",{name:"Previous month"}).click();
  await expect(page.getByRole("heading",{name:"October 2026"})).toBeVisible();
});
