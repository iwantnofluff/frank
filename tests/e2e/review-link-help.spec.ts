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

// The prompt above the name list (direct instruction, 2 Dec 2026), with an
// "i" on a computer saying how to pin or box part of the artwork.
test("the review link's prompt has an i that says how to pin or box part of the artwork", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.createClientContact("Priya Client", "priya@example.com");
  const token = await frank.createSharedLink({ canApprove: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  const lead = page.locator(".dk-side .rv-lead");
  await expect(lead).toContainText("Pick your name. Comment + Post or Approve.", { timeout: 20_000 });
  const pop = lead.locator(".rv-tip-pop");
  await expect(pop).toHaveCSS("opacity", "0");
  await lead.locator(".rv-tip").hover();
  await expect(pop).toHaveCSS("opacity", "1");
  await expect(pop).toHaveText("Comment on any part on the image or video with the Pin or Area selector below.");
});
