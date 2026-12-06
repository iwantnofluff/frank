import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };

// The phone's bar (decided directly, 5 Dec 2026): Clients, Notifications,
// Activity and Search along the foot, under 900px; the bell and search
// leave the top bar for it; no page titles there. Activity is everything
// across the projects you're part of (phase194), All or one client's
// (phase195); the team's only.
test("the team's phone bar: Clients, Notifications, Activity and Search", async ({ browser, frank }) => {
  test.setTimeout(120_000);
  await frank.insertCommentAsStaff("Can we make the logo bigger?", "public");
  // A second client, with a project and a post.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: other } = await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Other Client" }).select("id").single();
  const { data: otherProject, error: projectError } = await admin.from("projects").insert({ client_id: other!.id, name: "Other Planner", delivery: "scheduled" }).select("id").single();
  expect(projectError).toBeNull();
  await admin.from("creatives").insert({ project_id: otherProject!.id, name: "Other Client Post", format: "ig_feed", stage: 1, created_by: staffId });

  const ctx = await browser.newContext(phone);
  try {
    const page = await ctx.newPage();
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/dashboard`);
    const bar = page.getByRole("navigation", { name: "Phone" });
    await expect(bar).toBeVisible({ timeout: 20_000 });
    await expect(bar.locator(".tab")).toHaveText(["Clients", "Notifications", "Activity", "Search"]);
    await expect(bar.getByRole("link", { name: "Clients" })).toHaveAttribute("aria-current", "page");
    // No title on a phone.
    await expect(page.getByRole("heading", { name: "Clients", level: 1 })).toBeHidden();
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
    // On a phone, no title or filter (the bar names it).
    await expect(notif.locator(".notif-h")).toHaveCount(0);
    await expect(notif.getByRole("button", { name: "Filter by client" })).toHaveCount(0);
    // Mark All Read on the pills' row (direct instruction, 6 Dec 2026).
    const pill = (await notif.locator(".notif-tabs .chip").first().boundingBox())!;
    const mark = (await notif.getByRole("button", { name: "Mark All Read" }).boundingBox())!;
    expect(Math.abs(mark.y + mark.height / 2 - (pill.y + pill.height / 2))).toBeLessThan(3);
    expect(mark.x + mark.width).toBeLessThanOrEqual(390);
    await bar.getByRole("button", { name: "Notifications" }).click();
    await expect(notif).toBeHidden();
    // Open, then another tab: it closes, and that one opens.
    await bar.getByRole("button", { name: "Notifications" }).click();
    await expect(notif).toBeVisible();
    await bar.getByRole("link", { name: "Activity" }).click();
    await expect(notif).toBeHidden();
    await page.waitForURL("**/activity");
    await bar.getByRole("button", { name: "Notifications" }).click();
    await expect(notif).toBeVisible();
    await bar.getByRole("link", { name: "Clients" }).click();
    await expect(notif).toBeHidden();
    await page.waitForURL("**/dashboard");

    // Search, ready to type; a result goes there and closes it.
    await bar.getByRole("button", { name: "Search" }).click();
    const box = page.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
    await expect(box).toBeFocused();
    await page.keyboard.type("E2E Test Project");
    await page.getByRole("listbox", { name: "Search results" }).getByText("E2E Test Project", { exact: true }).click();
    await page.waitForURL(`**/projects/${frank.projectId}**`);
    await expect(box).toBeHidden();

    // Activity: All, then a pill a client, each line saying which client
    // and project; no title on a phone.
    await bar.getByRole("link", { name: "Activity" }).click();
    const pills = page.getByRole("group", { name: "Clients" });
    await expect(pills.getByRole("button", { name: "All" })).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
    await expect(page.getByRole("heading", { name: "Activity", level: 1 })).toBeHidden();
    await expect(bar.getByRole("link", { name: "Activity" })).toHaveAttribute("aria-current", "page");
    await expect(pills.getByRole("button")).toHaveText(["All", "E2E Test Client", "Other Client"]);
    const comment = page.locator(".pj-act", { hasText: "Can we make the logo bigger?" });
    await expect(comment.locator(".activity-project")).toHaveText("E2E Test Client · E2E Test Project");
    await expect(page.locator(".pj-act", { hasText: "Other Client Post" })).toBeVisible();
    await pills.getByRole("button", { name: "E2E Test Client" }).click();
    await expect(comment).toBeVisible();
    await expect(page.locator(".pj-act", { hasText: "Other Client Post" })).toHaveCount(0);
    // One client's lines name just the project.
    await expect(comment.locator(".activity-project")).toHaveText("E2E Test Project");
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
    await expect(bar.locator(".tab")).toHaveText(["Clients", "Notifications", "Search"], { timeout: 20_000 });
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
  // Titles stay on a computer.
  await expect(page.getByRole("heading", { name: "Clients", level: 1 })).toBeVisible();
});

// On a phone, nothing that leads to a page made for a computer, which would
// only say to open it there (decided directly, 6 Dec 2026): the picture's
// menu without My Profile, What's New or Workspace Settings; no client
// Settings cog; search offers no Settings pages; Help's links to them are
// words. A computer keeps them all.
test("a phone offers no link to a page made for a computer", async ({ browser, page, frank }) => {
  test.setTimeout(90_000);
  const ctx = await browser.newContext(phone);
  try {
    const p = await ctx.newPage();
    await frank.loginAsStaff(p);
    await p.goto(`${APP_URL}/clients/${frank.clientId}`);
    await expect(p.getByRole("navigation", { name: "Phone" })).toBeVisible({ timeout: 20_000 });
    // No client Settings cog.
    await expect(p.getByRole("link", { name: "E2E Test Client Settings" })).toBeHidden();
    // The picture's menu: just Sign out.
    await p.getByRole("button", { name: "Your account", exact: true }).click();
    const menu = p.getByRole("menu", { name: "Your account" });
    await expect(menu.getByRole("menuitem")).toHaveText(["Sign out"]);
    await p.getByRole("button", { name: "Your account", exact: true }).click();
    // Search: clients and projects, no Settings pages.
    await p.getByRole("navigation", { name: "Phone" }).getByRole("button", { name: "Search" }).click();
    await p.keyboard.type("settings");
    await expect(p.getByRole("listbox", { name: "Search results" })).toBeVisible();
    await expect(p.locator(".gsearch-hit", { hasText: "Workspace Settings" })).toHaveCount(0);
    await expect(p.locator(".gsearch-hit", { hasText: "Client Settings" })).toHaveCount(0);
    await p.getByRole("button", { name: "Close", exact: true }).click();
    // Concept Generator's Knowledge button.
    await admin.from("agencies").update({ plan: "agency" }).eq("id", frank.agencyId);
    await p.goto(`${APP_URL}/projects/${frank.projectId}/concepts`);
    await expect(p.locator(".concept-title")).toBeVisible({ timeout: 20_000 });
    await expect(p.getByRole("link", { name: "Knowledge", exact: true })).toBeHidden();
    // Help: a link to a Settings page is just its words.
    await p.getByRole("button", { name: "Ask Frank" }).click();
    const help = p.locator(".helppanel").first();
    await expect(help).toBeVisible();
    await expect(help.locator('a.help-link[href^="/settings"]')).toHaveCount(0);
  } finally {
    await ctx.close();
  }
  // A computer keeps them.
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await expect(page.getByRole("link", { name: "E2E Test Client Settings" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Your account", exact: true }).click();
  await expect(page.getByRole("menu", { name: "Your account" }).getByRole("menuitem", { name: "My Profile" })).toBeVisible();
});
