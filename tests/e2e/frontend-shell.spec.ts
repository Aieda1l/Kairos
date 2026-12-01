import {expect,test} from "@playwright/test";
import {prepareFixtureUser,waitForAppHydration} from "./helpers";
for(const width of [375,768,1023,1024,1025,1440]){
  test(`guest navigation at ${width}px remains accessible across resize`,async({page})=>{
    await page.setViewportSize({width,height:812}); await page.goto("/guest/calendar");
    await expect(page.getByRole("heading",{name:"Calendar",exact:true})).toBeVisible();
    if(width<1024)await page.getByRole("button",{name:"Open navigation"}).click();
    const nav=page.getByRole("navigation",{name:"Guest navigation"});
    await expect(nav.getByRole("link",{name:"Calendar"})).toHaveAttribute("aria-current","page");
    await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
    await expect(nav.getByRole("link",{name:"Assignments"})).toHaveAttribute("href","/guest/assignments");
    await expect(page.getByRole("link",{name:"Use an account"})).toBeVisible();
    for(const link of await nav.getByRole("link").all()){const box=(await link.boundingBox())!;expect(box.height).toBeGreaterThanOrEqual(44);expect(box.width).toBeGreaterThanOrEqual(44);}
    if(width<1024){await page.setViewportSize({width:1024,height:812});await expect(page.getByRole("dialog",{name:"Navigation"})).toBeVisible();await page.getByRole("button",{name:"Close navigation"}).click();}
    await page.getByRole("link",{name:"Skip to content"}).focus(); await expect(page.getByRole("link",{name:"Skip to content"})).toBeInViewport();
    await page.getByRole("link",{name:"Skip to content"}).click(); await expect(page.locator("#guest-main")).toBeFocused();
  });
}
test("account navigation identifies current destination and skip target",async({page,context})=>{
  await prepareFixtureUser(context,"alice"); await page.goto("/calendar");await waitForAppHydration(page);
  const nav=page.getByRole("navigation",{name:"Primary"});
  await expect(nav.getByRole("link",{name:"Calendar"})).toHaveAttribute("aria-current","page");
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1);
  await expect(nav.getByRole("link",{name:"All Assignments"})).toHaveAttribute("href","/assignments");
  await page.getByRole("link",{name:"Skip to content"}).focus(); await expect(page.getByRole("link",{name:"Skip to content"})).toBeInViewport();
  await page.getByRole("link",{name:"Skip to content"}).click();await expect(page.locator("#main-content")).toBeFocused();
});
