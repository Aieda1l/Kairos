import { expect, test } from "@playwright/test";
import { prepareFixtureUser, waitForAppHydration } from "./helpers";

test.use({ colorScheme: "light" });

test("keeps the account appearance choice across public and guest routes", async ({ page, context }) => {
  await prepareFixtureUser(context);
  await page.goto("/settings");
  await waitForAppHydration(page);

  const documentRoot = page.locator("html");
  await expect(documentRoot).toHaveCSS("color-scheme", "light");
  const settings = page.getByRole("main");
  await settings.getByRole("button", { name: "Toggle theme" }).click();
  await expect(documentRoot).toHaveCSS("color-scheme", "dark");

  const timezone = settings.getByLabel("Display timezone");
  await expect(timezone).toHaveCSS("border-top-color", "rgb(147, 133, 169)");
  await expect(timezone).toHaveCSS("color", "rgb(247, 244, 252)");
  const saveTimezone = settings.getByRole("button", { name: "Save timezone" });
  await expect(saveTimezone).toHaveCSS("background-color", "rgb(187, 154, 255)");
  await expect(saveTimezone).toHaveCSS("color", "rgb(34, 17, 51)");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(saveTimezone).toHaveCSS("transition-duration", "0s");

  // The inline appearance script must work while the app's JavaScript is still unavailable.
  await page.route("**/*", (route) =>
    route.request().resourceType() === "script" ? route.abort() : route.continue(),
  );
  await page.goto("/privacy");
  await expect(page.getByRole("heading", { name: "Privacy", exact: true })).toBeVisible();
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(20, 17, 30)");
  await expect(documentRoot).toHaveCSS("color-scheme", "dark");

  await page.unroute("**/*");
  await page.goto("/guest/settings");
  await expect(page.getByRole("heading", { name: "Display preferences" })).toBeVisible();
  await expect(documentRoot).toHaveCSS("color-scheme", "dark");
});

test("follows the browser color scheme in a fresh context", async ({ page }) => {
  await page.goto("/privacy");
  const documentRoot = page.locator("html");
  await expect(documentRoot).toHaveCSS("color-scheme", "light");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(documentRoot).toHaveCSS("color-scheme", "dark");
});

test("loads Geist Sans from the same origin", async ({ page }) => {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) => response.request().resourceType() === "font" &&
        new URL(response.url()).pathname === "/fonts/geist-sans-variable.woff2",
    ),
    page.goto("/privacy"),
  ]);

  expect(response.ok()).toBe(true);
  expect(new URL(response.url()).origin).toBe(new URL(page.url()).origin);
  expect(await page.evaluate(async () => {
    const loaded = await document.fonts.load('16px "Geist Sans"');
    return loaded.some((font) => font.status === "loaded");
  })).toBe(true);
});
