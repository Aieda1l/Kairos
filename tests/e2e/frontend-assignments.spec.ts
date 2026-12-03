import {expect,test} from "@playwright/test";
import {prepareFixtureUser,waitForAppHydration} from "./helpers";

test.beforeEach(async({page,context})=>{
  await prepareFixtureUser(context);
  const response=await context.request.post("/api/sources/canvas/connect",{data:{feedUrl:"https://canvas.uw.edu/feeds/calendars/kairos-e2e-fixture.ics?token=synthetic-working"}});
  expect(response.ok()).toBe(true);
  await page.goto("/assignments");
  await waitForAppHydration(page);
});

test("compact rows retain source, status and due date and open details",async({page})=>{
  await page.setViewportSize({width:375,height:812});
  const row=page.getByRole("button",{name:"View Fixture Homework details"});
  await expect(row).toBeVisible();
  await expect(row).toContainText("Canvas");
  await expect(row).toContainText("Status unavailable");
  await expect(row).toContainText(/Oct/);
  await expect(page.getByRole("table")).toBeHidden();
  await row.click();
  const dialog=page.getByRole("dialog",{name:"Fixture Homework"});
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("Canvas",{exact:true})).toBeVisible();
  await dialog.getByRole("button",{name:"Close dialog"}).click();
  await expect(row).toBeFocused();
});

test("desktop table exposes headers, count, sort and clear filters",async({page})=>{
  await page.setViewportSize({width:1440,height:900});
  const table=page.getByRole("table");
  await expect(table).toBeVisible();
  for(const name of ["Assignment","Course","Due","Source","Status","Grade"]) await expect(table.getByRole("columnheader",{name,exact:true})).toBeVisible();
  await expect(page.getByText("1 assignment",{exact:true})).toBeVisible();
  await page.getByLabel("Sort by").selectOption("status");
  await expect(table.getByText("Status unavailable")).toBeVisible();
  await page.getByLabel("Search").fill("no match");
  await expect(page.getByText("No matching assignments")).toBeVisible();
  await page.getByRole("button",{name:"Clear filters"}).click();
  await expect(table).toBeVisible();
});

test("medium layout keeps due date and title readable at enlarged text",async({page})=>{
  await page.setViewportSize({width:768,height:900});
  await page.addStyleTag({content:"html { font-size: 200%; }"});
  const row=page.getByRole("button",{name:"View Fixture Homework details"});
  await expect(row).toBeVisible();
  await expect(row).toContainText(/Oct/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
});
