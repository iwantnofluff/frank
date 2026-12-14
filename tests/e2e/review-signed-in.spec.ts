import { test, expect } from "./fixtures";

// Who's looking, in a bar along the top of a review link (direct
// instruction, 14 Dec 2026; a picture by the logos first, which didn't
// work): signed in, their picture, "Signed in as" their name and whose,
// Open in Frank and Sign out, with "Commenting as …" over the comment box;
// a guest, a plain person and Sign in, coming back to the link.
test("a review link's bar says who's looking", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const token = await frank.createSharedLink();
  // A guest: Sign in, back to this link.
  const g = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guest = await g.newPage();
  await guest.goto(`/review/${token}`);
  const signIn = guest.locator(".rv-bar").getByRole("link", { name: "Sign in" });
  await expect(signIn).toBeVisible({ timeout: 20_000 });
  await expect(signIn).toHaveAttribute("href", `/login?redirect_to=${encodeURIComponent(`/review/${token}`)}`);
  await expect(guest.locator(".cmt-as")).toHaveCount(0);
  await g.close();

  // The team.
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  const bar = page.locator(".rv-bar");
  await expect(bar).toContainText("Signed in as E2E Staff · E2E Test Agency", { timeout: 20_000 });
  await expect(bar.getByRole("link", { name: "Open in Frank" })).toHaveAttribute("href", `/creatives/${frank.creativeId}`);
  await expect(page.locator(".cmt-as")).toHaveText("Commenting as E2E Staff");
  // The page still fits the window, the bar above it.
  expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);

  // On a phone: one line, the agency logo back in the top row.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/review/${token}`);
  await expect(bar).toContainText("Signed in as E2E Staff", { timeout: 20_000 });
  expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(40);
  await expect(page.locator(".m-top .rv-agency")).toBeVisible();

  // Sign out: the link stays, as a guest's.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/review/${token}`);
  await bar.getByRole("button", { name: "Sign out" }).click({ timeout: 20_000 });
  await expect(page.locator(".rv-bar").getByRole("link", { name: "Sign in" })).toBeVisible({ timeout: 20_000 });
  expect(page.url()).toContain(`/review/${token}`);
});
