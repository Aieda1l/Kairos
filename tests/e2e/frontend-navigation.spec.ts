import { expect, test, type Page } from "@playwright/test";
import { prepareFixtureUser, waitForAppHydration } from "./helpers";

test("unknown routes retain a themed framework 404", async ({ page }) => {
  const response = await page.goto("/kairos-frontend-test-missing");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Return home" })).toHaveAttribute("href", "/");
});

async function openAssignmentDetails(page: Page) {
  const trigger = page.getByRole("button", { name: "View Fixture Homework details" });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Fixture Homework" });
  await expect(dialog).toBeVisible();

  return { trigger, dialog };
}

test.describe("assignment details", () => {
  test.beforeEach(async ({ page, context }) => {
    await prepareFixtureUser(context);
    const connection = await context.request.post("/api/sources/canvas/connect", {
      data: {
        feedUrl: "https://canvas.uw.edu/feeds/calendars/kairos-e2e-fixture.ics?token=synthetic-working",
      },
    });
    expect(connection.ok()).toBe(true);
    await page.goto("/assignments");
    await waitForAppHydration(page);
  });

  test("cycles keyboard focus between the first and last detail actions", async ({ page }) => {
    const { dialog } = await openAssignmentDetails(page);
    const close = dialog.getByRole("button", { name: "Close dialog" });
    const source = dialog.getByRole("link", { name: "Open in Canvas" });
    await expect(close).toBeFocused();

    await page.keyboard.press("Tab");
    await expect(source).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(close).toBeFocused();
    await page.keyboard.press("Shift+Tab");
    await expect(source).toBeFocused();
  });

  test("restores the assignment trigger on Escape", async ({ page }) => {
    const { trigger, dialog } = await openAssignmentDetails(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("restores the assignment trigger on close button or backdrop click", async ({ page }) => {
    const { trigger, dialog } = await openAssignmentDetails(page);
    await dialog.getByRole("button", { name: "Close dialog" }).click();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();

    await trigger.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(8, 8);
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("clicking detail padding keeps the dialog open", async ({ page }) => {
    const { dialog } = await openAssignmentDetails(page);
    const bounds = await dialog.boundingBox();
    expect(bounds).not.toBeNull();
    await page.mouse.click(bounds!.x + 5, bounds!.y + 5);
    await expect(dialog).toBeVisible();
  });
  test("focuses the current view if resizing hides the invoking control", async ({ page }) => {
    const { dialog } = await openAssignmentDetails(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("main")).toBeFocused();
  });
});

test("mobile navigation starts focus inside the sheet and restores it on Escape", async ({ page, context }) => {
  await prepareFixtureUser(context);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/upcoming");
  await waitForAppHydration(page);

  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  const sheet = page.getByRole("dialog", { name: "Navigation" });
  await expect(sheet.getByRole("button", { name: "Close navigation" })).toBeFocused();

  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("clicking the sheet's empty interior keeps navigation open", async ({ page, context }) => {
  await prepareFixtureUser(context);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/upcoming");
  await waitForAppHydration(page);
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  const sheet = page.getByRole("dialog", { name: "Navigation" });
  const bounds = await sheet.boundingBox();
  expect(bounds).not.toBeNull();
  await page.mouse.click(bounds!.x + bounds!.width / 2, bounds!.y + bounds!.height - 8);
  await expect(sheet).toBeVisible();
  await page.mouse.click(360, 400);
  await expect(sheet).toBeHidden();
  await expect(trigger).toBeFocused();
});
