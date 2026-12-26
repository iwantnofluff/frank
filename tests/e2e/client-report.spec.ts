import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";
import { dayKey, growthIn, periodOf, thisMonth } from "@/lib/client-report";

// A client's Report (decided directly, 25 Dec 2026), opened beside Settings
// on its project: what was delivered, what's waiting on them, what's next,
// and their Instagram's growth. The team's only.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DAY = 86_400_000;
const from = (days: number) => new Date(Date.now() + days * DAY).toISOString();
// The page is this month so far: just into it, whatever today is, and the
// middle of the one before.
const NOW = new Date();
const thisMonthAt = new Date(NOW.getFullYear(), NOW.getMonth(), 1, 0, 1).toISOString();
const monthBefore = new Date(NOW.getFullYear(), NOW.getMonth() - 1, 15, 12).toISOString();

async function seed(frank: Frank) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("projects").update({ type: "Social Media" }).eq("id", frank.projectId);
  // The fixture's own post, off the page.
  await admin.from("creatives").update({ archived_at: from(0) }).eq("id", frank.creativeId);
  const { data: web } = await admin
    .from("projects")
    .insert({ client_id: frank.clientId, name: "E2E Website", type: "Web", delivery: "continuous" })
    .select("id")
    .single();
  const rows = [
    { project_id: frank.projectId, name: "Out This Month", format: "ig_reel", formats: ["ig_reel"], stage: 6, scheduled_at: thisMonthAt, approved_at: from(-32) },
    { project_id: frank.projectId, name: "Out The Month Before", format: "ig_feed", formats: ["ig_feed"], stage: 5, scheduled_at: monthBefore, approved_at: from(-65) },
    { project_id: frank.projectId, name: "With Them Late", format: "ig_feed", formats: ["ig_feed"], stage: 4, scheduled_at: from(-2) },
    { project_id: frank.projectId, name: "Sent Back", format: "ig_feed", formats: ["ig_feed"], stage: 4, exception: "changes_requested", scheduled_at: from(5) },
    { project_id: frank.projectId, name: "Ready To Go", format: "ig_feed", formats: ["ig_feed"], stage: 5, scheduled_at: from(3), approved_at: from(-1) },
    { project_id: web!.id, name: "Home Page Built", stage: 5, approved_at: thisMonthAt, due_on: from(-1).slice(0, 10) },
  ];
  for (const r of rows) {
    const { error } = await admin.from("creatives").insert({ created_by: staffId, ...r });
    expect(error).toBeNull();
  }
  // Called off, on a Cancel of the workspace's own in Live and one planned.
  const { data: client } = await admin.from("clients").select("agency_id").eq("id", frank.clientId).single();
  for (const [stage, scheduled_at] of [[6, thisMonthAt], [3, from(4)]] as const) {
    const { data: cancel, error } = await admin.from("stage_statuses").insert({ agency_id: client!.agency_id, stage, label: `Cancel ${stage}`, position: 9 }).select("id").single();
    expect(error).toBeNull();
    const { data: off } = await admin
      .from("creatives")
      .insert({ created_by: staffId, project_id: frank.projectId, name: `Called Off ${stage}`, format: "ig_feed", formats: ["ig_feed"], stage, scheduled_at, approved_at: stage === 6 ? from(-32) : null })
      .select("id")
      .single();
    const { data: set } = await admin.from("creatives").update({ status_id: cancel!.id }).eq("id", off!.id).select("status_id").single();
    expect(set!.status_id).toBe(cancel!.id);
  }
  const late = (await admin.from("creatives").select("id").eq("name", "Out This Month").eq("project_id", frank.projectId).single()).data!.id;
  await admin.from("post_live_dates").upsert({ creative_id: late, live_at: thisMonthAt, scheduled_at: thisMonthAt, source: "instagram", instagram_media_id: `m-${late}`, permalink: "https://www.instagram.com/p/REPORT/" });
}

const tile = (page: import("@playwright/test").Page, label: string) =>
  page.locator(".rp-stats .stat").filter({ has: page.getByText(label, { exact: true }) });
const section = (page: import("@playwright/test").Page, title: string) => page.locator(".rp-sec").filter({ has: page.getByRole("heading", { name: title }) });

test("the Report opens beside Settings and says what's done, waiting and next, by project", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seed(frank);
  const { data: conn } = await admin
    .from("instagram_connections")
    .insert({ client_id: frank.clientId, ig_user_id: "17841400000000238", username: "e2e_report", connected_by_name: "E2E Staff" })
    .select("id")
    .single();
  const counts = Array.from({ length: 40 }, (_, i) => ({ on: dayKey(new Date(Date.now() + (i - 39) * DAY)), followers: 4000 + i * 12 }));
  await admin.from("instagram_daily_counts").insert(counts.map((c) => ({ connection_id: conn!.id, client_id: frank.clientId, on_date: c.on, followers_count: c.followers })));
  // None on the first of a month: it has only that day.
  const growth = growthIn(counts, periodOf(thisMonth(NOW), NOW));
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.locator(".tray.actions").getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("heading", { name: "E2E Test Client Report" })).toBeVisible();
  await expect(page.locator(".crumb")).toContainText("Report");

  // This project alone to begin with.
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("1");
  await expect(tile(page, "Delivered").locator(".an-hint")).toHaveText(/^1 in \w+ \d{4}$/);
  await expect(tile(page, "Waiting for approval").locator(".n")).toHaveText("1");
  await expect(tile(page, "Waiting for approval").locator(".an-hint")).toHaveText("1 past the planned date");
  await expect(tile(page, "Coming up").locator(".n")).toHaveText("2");
  // Followers are Instagram Growth's alone; with no figures, no row of them.
  await expect(tile(page, "Instagram followers")).toHaveCount(0);
  await expect(page.locator(".rp-results")).toHaveCount(0);
  if (growth) await expect(section(page, "Instagram Growth")).toContainText(`+${growth.change} followers`);
  await expect(section(page, "What We Delivered").getByRole("link", { name: "See on Instagram" })).toHaveAttribute("href", "https://www.instagram.com/p/REPORT/");
  await expect(section(page, "Waiting for Approval")).toContainText("With Them Late");
  // Sent back is the team's, and said as the client would hear it.
  await expect(section(page, "What’s Next").locator("li").filter({ hasText: "Sent Back" })).toContainText("In progress");
  await expect(section(page, "What’s Next").locator("li").filter({ hasText: "Ready To Go" })).toContainText("Approved");
  // Cancelled: neither delivered nor still to come (reported directly).
  await expect(page.locator(".report")).not.toContainText("Called Off");
  // Pointing at one shows the post, as the table does; away from it, gone.
  const next = section(page, "What’s Next").locator("li").filter({ hasText: "Ready To Go" });
  const preview = page.locator(".evpop.phonepop");
  await next.hover();
  await expect(preview).toBeVisible();
  await expect(preview).toContainText("e2e_report");
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${process.env.SHOT_DIR}/hover.png` });
  }
  await preview.hover();
  await page.waitForTimeout(400);
  await expect(preview).toBeVisible();
  await page.mouse.move(2, 2);
  await expect(preview).toHaveCount(0);

  // The chart's figures, by the arrow keys.
  if (growth) {
    const plot = page.locator(".rp-plot");
    await plot.focus();
    await expect(page.locator(".rp-tip b")).toHaveText("4,468");
    await plot.press("ArrowLeft");
    await expect(page.locator(".rp-tip b")).toHaveText("4,456");
  }
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/report.png`, fullPage: true });

  // All of the client's work.
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "All projects" });
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("2");
  // Each thing once: posts as cards, the rest listed under them.
  await expect(section(page, "What We Delivered")).toHaveCount(1);
  await expect(section(page, "What We Delivered").getByRole("article")).toHaveCount(1);
  await expect(section(page, "What We Delivered").locator(".rp-list li")).toHaveCount(1);
  await expect(section(page, "What We Delivered").locator(".rp-list li")).toContainText("E2E Website");
  await expect(page.getByRole("heading", { name: "Post by Post" })).toHaveCount(0);
  // Website work alone: nothing of Instagram's.
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "E2E Website" });
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("1");
  await expect(page.getByRole("heading", { name: "Instagram Growth" })).toHaveCount(0);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/report-web.png` });

  // A client's posts are set against their contract.
  await admin.from("client_preferences").upsert({ client_id: frank.clientId, contracted_posts_per_month: 15 }, { onConflict: "client_id" });
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "All projects" });
  await page.waitForURL(/project=all/);
  await page.reload();
  await expect(tile(page, "Delivered").locator(".an-hint")).toHaveText("1 of 15 posts in the contract");
  // No dates to pick: only this month, until others are generated.
  await expect(page.getByLabel("Month", { exact: true }).locator("option")).toHaveText([`${NOW.toLocaleDateString("en-GB", { month: "long" })} so far`]);
});

test("the Report is the team's only", async ({ browser, frank }) => {
  test.setTimeout(60_000);
  const ctx = await browser.newContext();
  try {
    const client = await ctx.newPage();
    await frank.loginAsClient(client);
    await client.goto(`${APP_URL}/projects/${frank.projectId}`);
    await expect(client.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(client.getByRole("link", { name: "Report" })).toHaveCount(0);
    await client.goto(`${APP_URL}/projects/${frank.projectId}/report`);
    await expect(client.getByText("Reports are your agency’s")).toBeVisible();
  } finally {
    await ctx.close();
  }
});

test("the Report fits a phone", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await seed(frank);
  await page.setViewportSize(PHONE_VIEWPORT);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("1");
  await expect(page.getByText(/Connect their account in/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  // Both pickers inside the page's edge.
  const project = (await page.getByLabel("Project", { exact: true }).boundingBox())!;
  expect(project.x + project.width).toBeLessThanOrEqual(PHONE_VIEWPORT.width - 10);
  if (process.env.SHOT_DIR) {
    await page.screenshot({ path: `${process.env.SHOT_DIR}/report-phone.png`, fullPage: true });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${process.env.SHOT_DIR}/project-phone.png` });
  }
});

// Direct instruction, 25 Dec 2026.
test("the Report keeps its project selected on the left, and closes to it", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  const close = page.getByRole("link", { name: "Close Report" });
  await expect(close).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "E2E Test Project Planner" })).toHaveAttribute("aria-current", "true");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/report-close.png` });
  // Where Settings has its own.
  await page.goto(`${APP_URL}/clients/${frank.clientId}/settings`);
  const settingsClose = page.getByRole("button", { name: "Close Client Settings" });
  await expect(settingsClose).toBeVisible();
  // Once the page has finished sliding in.
  await page.waitForTimeout(600);
  const box = await settingsClose.boundingBox();
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  await expect.poll(() => close.boundingBox()).toEqual(box);
  // The strip Settings keeps down the right for it (direct instruction),
  // and the X stays in view as the page scrolls.
  const [left, right] = await page.locator(".rp-stats").first().evaluate((el) => {
    const [pad, b] = [el.closest(".pad")!.getBoundingClientRect(), el.getBoundingClientRect()];
    return [b.left - pad.left, pad.right - b.right];
  });
  expect(Math.abs(left - right)).toBeLessThanOrEqual(1);
  expect(right).toBeGreaterThanOrEqual(62);
  await page.setViewportSize({ width: 1440, height: 420 });
  await page.getByRole("heading", { name: "Waiting for Approval" }).scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { level: 1 })).not.toBeInViewport();
  await expect.poll(async () => Math.round((await close.boundingBox())!.y)).toBe(92);
  await close.click();
  await expect(page).toHaveURL(new RegExp(`/projects/${frank.projectId}$`));
});
