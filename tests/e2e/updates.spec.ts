import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";
import { CURRENT_RELEASE, RELEASES } from "../../lib/releases";
import { displayVersion } from "../../lib/release-version";
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
// Frank's updates (direct instruction): a new version is a dot on the
// team's picture and by What's New in its menu (decided directly, 5 Dec
// 2026: out of the bell, which counts only what needs you), opening the
// Updates page, which reads it; earlier ones open from their links; a newer
// version live offers to reload; Clients get no notice.
test("a new version is a dot by What's New, opens Updates, and a newer one offers to reload", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  // Seen none yet (the fixture marks today's as seen for every other test).
  await admin.from("users").update({ releases_seen: null }).eq("email", frank.staffEmail);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(APP_URL + "/dashboard");
  const me = page.getByRole("button", { name: /^Your account/ });
  await expect(me).toHaveAttribute("aria-label", "Your account, what's new in Frank", { timeout: 20_000 });
  await expect(page.locator(".news-dot.on-avatar")).toBeVisible();
  // Not in the bell, nor its count.
  await expect(page.getByRole("button", { name: "Notifications", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Notifications", exact: true }).click();
  const panel = page.getByRole("dialog", { name: "Notifications" });
  await expect(panel).toBeVisible();
  await expect(panel).not.toContainText(`Frank ${displayVersion(CURRENT_RELEASE.version)} is here`);
  await page.keyboard.press("Escape");
  await me.click();
  const menu = page.getByRole("menu", { name: "Your account" });
  const whatsNew = menu.getByRole("menuitem", { name: /What’s New/ });
  await expect(whatsNew.locator(".news-dot")).toBeVisible();
  await whatsNew.click();
  await page.waitForURL("**/settings/general/updates");
  await expect(page.getByRole("heading", { name: "Updates" })).toBeVisible();
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await expect.poll(async () => (await admin.from("users").select("releases_seen").eq("id", staffId).single()).data!.releases_seen).toBe(CURRENT_RELEASE.version);
  const earlier = RELEASES[1];
  await page.locator(".rel-link", { hasText: earlier.title }).click();
  await expect(page.locator(".rel-row", { hasText: earlier.title })).toContainText(earlier.changes[0]);
  // Seen: no dot now.
  await page.goto(APP_URL + "/dashboard");
  await expect(page.getByRole("button", { name: "Your account", exact: true })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator(".news-dot")).toHaveCount(0);
  // A newer version live: the reload bar.
  const next = CURRENT_RELEASE.version.replace(/^(\d+)\.(\d+)\..*$/, (_, a, b) => `${a}.${Number(b) + 1}.0`);
  await page.route("**/api/version", (r) => r.fulfill({ json: { version: next } }));
  await page.goto(APP_URL + "/dashboard");
  await expect(page.locator(".updready")).toContainText(`Frank ${displayVersion(next)} is ready`, { timeout: 20_000 });
  // A Client: no dot, no What's New.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const c = await ctx.newPage();
  await frank.loginAsClient(c);
  await c.goto(APP_URL + "/dashboard");
  await c.getByRole("button", { name: "Your account", exact: true }).click({ timeout: 20_000 });
  await expect(c.getByRole("menu", { name: "Your account" })).toBeVisible();
  await expect(c.getByRole("menuitem", { name: /What’s New/ })).toHaveCount(0);
  await expect(c.locator(".news-dot")).toHaveCount(0);
  await ctx.close();
});

// A review link too (direct instruction: a client's open tab ran the old
// version): in their words, at the top, and Reload loads the page again.
test("a review link offers a reload once a newer version is live", async ({ page, frank }) => {
  const token = await frank.createSharedLink();
  const next = CURRENT_RELEASE.version.replace(/^(\d+)\.(\d+)\..*$/, (_, a, b) => `${a}.${Number(b) + 1}.0`);
  await page.route("**/api/version", (r) => r.fulfill({ json: { version: next } }));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${APP_URL}/review/${token}`);
  const bar = page.locator(".updready.on-link");
  await expect(bar).toHaveText(/This page has been updated\. Reload to see the latest\./, { timeout: 20_000 });
  const box = (await bar.boundingBox())!;
  expect(box.y).toBeLessThan(100);
  const reloaded = page.waitForEvent("load");
  await bar.getByRole("button", { name: "Reload" }).click();
  await reloaded;
});
