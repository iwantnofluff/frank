import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const anon = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

// The phone's bar (decided directly, 5 Dec 2026): Home, Notifications,
// Activity and Search along the foot, under 900px; the bell and search
// leave the top bar for it. Activity is everything across the projects
// you're part of (phase194), All or one project's; the team's only.
test("the team's phone bar: Home, Notifications, Activity and Search", async ({ browser, frank }) => {
  test.setTimeout(120_000);
  await frank.insertCommentAsStaff("Can we make the logo bigger?", "public");
  const other = await frank.createContinuousProject();
  await frank.createContinuousCreative(other, { name: "Other Project Post" });

  const ctx = await browser.newContext(phone);
  try {
    const page = await ctx.newPage();
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/dashboard`);
    const bar = page.getByRole("navigation", { name: "Phone" });
    await expect(bar).toBeVisible({ timeout: 20_000 });
    await expect(bar.locator(".tab")).toHaveText(["Home", "Notifications", "Activity", "Search"]);
    await expect(bar.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    // The bell's left the top bar.
    await expect(page.locator(".topbar > .bell[aria-label^='Notifications']")).toBeHidden();
    // The page ends above the bar.
    const app = (await page.locator(".app").boundingBox())!;
    const barBox = (await bar.boundingBox())!;
    expect(app.y + app.height).toBeLessThanOrEqual(barBox.y + 1);

    // Notifications, full screen, and closed again by its tab.
    await bar.getByRole("button", { name: "Notifications" }).click();
    const notif = page.getByRole("dialog", { name: "Notifications" });
    await expect(notif).toBeVisible();
    await expect(bar.getByRole("button", { name: "Notifications" })).toHaveAttribute("aria-pressed", "true");
    await bar.getByRole("button", { name: "Notifications" }).click();
    await expect(notif).toBeHidden();

    // Search, ready to type; a result goes there and closes it.
    await bar.getByRole("button", { name: "Search" }).click();
    const box = page.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
    await expect(box).toBeFocused();
    await page.keyboard.type("E2E Test Project");
    await page.getByRole("listbox", { name: "Search results" }).getByText("E2E Test Project", { exact: true }).click();
    await page.waitForURL(`**/projects/${frank.projectId}**`);
    await expect(box).toBeHidden();

    // Activity: All, then a pill a project, each line saying which.
    await bar.getByRole("link", { name: "Activity" }).click();
    await expect(page.getByRole("heading", { name: "Activity", level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(bar.getByRole("link", { name: "Activity" })).toHaveAttribute("aria-current", "page");
    const pills = page.getByRole("group", { name: "Projects" });
    await expect(pills.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true");
    const comment = page.locator(".pj-act", { hasText: "Can we make the logo bigger?" });
    await expect(comment).toContainText("E2E Test Project");
    await expect(page.locator(".pj-act", { hasText: "Other Project Post" })).toBeVisible();
    await pills.getByRole("button", { name: "E2E Test Project" }).click();
    await expect(comment).toBeVisible();
    await expect(page.locator(".pj-act", { hasText: "Other Project Post" })).toHaveCount(0);
    // One project's lines don't repeat its name.
    await expect(comment.locator(".activity-project")).toHaveCount(0);
    await comment.getByRole("link", { name: "E2E Test Creative" }).click();
    await page.waitForURL(`**/creatives/${frank.creativeId}`);
  } finally {
    await ctx.close();
  }
});

test("a client's phone bar has no Activity, and the feed gives them nothing", async ({ browser, page, frank }) => {
  test.setTimeout(90_000);
  await frank.insertCommentAsStaff("A team note.", "public");
  const ctx = await browser.newContext(phone);
  try {
    const cp = await ctx.newPage();
    await frank.loginAsClient(cp);
    await cp.goto(`${APP_URL}/dashboard`);
    const bar = cp.getByRole("navigation", { name: "Phone" });
    await expect(bar.locator(".tab")).toHaveText(["Home", "Notifications", "Search"], { timeout: 20_000 });
    await cp.goto(`${APP_URL}/activity`);
    await expect(cp.getByText("Activity is your agency’s")).toBeVisible({ timeout: 20_000 });
  } finally {
    await ctx.close();
  }
  const c = anon();
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const { data, error } = await c.rpc("my_activity_feed", {});
  expect(error).toBeNull();
  expect(data).toEqual([]);
  // The team's own call does see it.
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  expect(((await s.rpc("my_activity_feed", {})).data ?? []).some((r: { kind: string }) => r.kind === "comment")).toBe(true);

  // On a computer: no bar, the bell and search where they were.
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await expect(page.locator(".topbar > .bell[aria-label^='Notifications']")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("combobox", { name: "Search pages, clients, projects and posts" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Phone" })).toBeHidden();
});
