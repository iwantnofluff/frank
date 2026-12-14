import { test, expect } from "./fixtures";

// Who's signed in, on a review link (direct instruction, 14 Dec 2026):
// their picture (or initials) with a menu saying who and for whom, Open in
// Frank and Sign out, and "Commenting as …" over the comment box. Nothing
// for a guest. On a computer at the logos' right; on a phone in the agency
// logo's place, so Help stays on the screen.
test("a review link says who's signed in", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const token = await frank.createSharedLink();
  // A guest: nothing.
  const g = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guest = await g.newPage();
  await guest.goto(`/review/${token}`);
  await expect(guest.locator(".rv-help").first()).toBeVisible({ timeout: 20_000 });
  await expect(guest.locator(".rv-me")).toHaveCount(0);
  await expect(guest.locator(".cmt-as")).toHaveCount(0);
  await g.close();
  // The team.
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  const me = page.locator(".dk-items, .rv-head").locator(".rv-me-btn").first();
  await expect(me).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".cmt-as")).toHaveText("Commenting as E2E Staff");
  await me.click();
  const menu = page.getByRole("menu", { name: "Your account" });
  await expect(menu).toContainText("Signed in as");
  await expect(menu).toContainText("E2E Staff");
  await expect(menu).toContainText("E2E Test Agency");
  await expect(menu.getByRole("menuitem", { name: "Open in Frank" })).toHaveAttribute("href", `/creatives/${frank.creativeId}`);
  // On a phone.
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/review/${token}`);
  const mme = page.locator(".m-top .rv-me-btn");
  await expect(mme).toBeVisible({ timeout: 20_000 });
  const top = (await page.locator(".m-top").boundingBox())!;
  const help = (await page.locator(".m-top .rv-help").boundingBox())!;
  // Help still on the screen: the picture takes the agency logo's place.
  expect(help.x + help.width).toBeLessThanOrEqual(top.x + top.width);
  await expect(page.locator(".m-top .rv-agency")).toBeHidden();
  // A client's person, signed in: who and for whom. (The fixture's client
  // user isn't on the client's list of people who comment, so has no box.)
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const client = await c.newPage();
  await frank.loginAsClient(client);
  await client.goto(`/review/${token}`);
  await expect(client.locator(".rv-me-btn")).toBeVisible({ timeout: 20_000 });
  await client.locator(".rv-me-btn").click();
  await expect(client.getByRole("menu", { name: "Your account" })).toContainText("E2E Test Client");
  await c.close();
  // Sign out: the link stays, as a guest's.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  await page.locator(".rv-me-btn").first().click({ timeout: 20_000 });
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page.locator(".rv-help").first()).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".rv-me")).toHaveCount(0);
  expect(page.url()).toContain(`/review/${token}`);
});
