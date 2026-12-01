import { test, expect, PHONE_VIEWPORT } from "./fixtures";

// Help on a review link (decided directly, 1 Dec 2026): a "?" at the top
// right opening four articles written for the link (lib/link-help.ts), on a
// computer and a phone, for a visitor and the team alike.
const TITLES = ["Reviewing a Post", "Pointing at Part of the Artwork", "Approving a Post", "Seeing All Your Posts in One Place"];

test("a review link's Help opens its four articles, on a computer and a phone", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const token = await frank.createSharedLink();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  const help = page.locator(".dk-side").getByRole("button", { name: "Help", exact: true });
  await expect(help).toBeVisible({ timeout: 20_000 });
  await help.click();
  const panel = page.getByRole("complementary", { name: "Help" });
  await expect(panel.locator(".help-row b")).toHaveText(TITLES);
  await panel.getByRole("button", { name: /^Approving a Post/ }).click();
  await expect(panel.locator(".help-title")).toHaveText("Approving a Post");
  await expect(panel).toContainText("Approve only shows when your agency has let you approve on this link.");
  await panel.getByRole("button", { name: "Back" }).click();
  await expect(panel.locator(".help-row")).toHaveCount(4);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);

  // A phone: the "?" at the end of the top bar.
  const ctx = await browser.newContext({ viewport: PHONE_VIEWPORT });
  const phone = await ctx.newPage();
  await phone.goto(`/review/${token}`);
  await phone.locator(".m-top").getByRole("button", { name: "Help", exact: true }).click({ timeout: 20_000 });
  await expect(phone.getByRole("complementary", { name: "Help" }).locator(".help-row b")).toHaveText(TITLES);
  await ctx.close();

  // The team, signed in on the link: the same.
  await frank.loginAsStaff(page);
  await page.goto(`/review/${token}`);
  await expect(page.locator(".rv-team")).toBeVisible({ timeout: 20_000 });
  await page.locator(".dk-side").getByRole("button", { name: "Help", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "Help" }).locator(".help-row")).toHaveCount(4);
});
