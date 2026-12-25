import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";

// A client's Report (decided directly, 25 Dec 2026), opened beside Settings
// on its project: what was delivered, what's waiting on them, what's next,
// their Instagram's growth, and the team's notes. The team's only.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DAY = 86_400_000;
const from = (days: number) => new Date(Date.now() + days * DAY).toISOString();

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
    { project_id: frank.projectId, name: "Out Last Week", format: "ig_reel", formats: ["ig_reel"], stage: 6, scheduled_at: from(-8), approved_at: from(-12) },
    { project_id: frank.projectId, name: "Out The Month Before", format: "ig_feed", formats: ["ig_feed"], stage: 5, scheduled_at: from(-40), approved_at: from(-45) },
    { project_id: frank.projectId, name: "With Them Late", format: "ig_feed", formats: ["ig_feed"], stage: 4, scheduled_at: from(-2) },
    { project_id: frank.projectId, name: "Sent Back", format: "ig_feed", formats: ["ig_feed"], stage: 4, exception: "changes_requested", scheduled_at: from(5) },
    { project_id: frank.projectId, name: "Ready To Go", format: "ig_feed", formats: ["ig_feed"], stage: 5, scheduled_at: from(3), approved_at: from(-1) },
    { project_id: web!.id, name: "Home Page Built", stage: 5, approved_at: from(-3), due_on: from(-1).slice(0, 10) },
  ];
  for (const r of rows) {
    const { error } = await admin.from("creatives").insert({ created_by: staffId, ...r });
    expect(error).toBeNull();
  }
  const late = (await admin.from("creatives").select("id").eq("name", "Out Last Week").eq("project_id", frank.projectId).single()).data!.id;
  await admin.from("post_live_dates").upsert({ creative_id: late, live_at: from(-7), scheduled_at: from(-8), source: "instagram", instagram_media_id: `m-${late}`, permalink: "https://www.instagram.com/p/REPORT/" });
}

const tile = (page: import("@playwright/test").Page, label: string) =>
  page.locator(".rp-stats .stat").filter({ has: page.getByText(label, { exact: true }) });
const section = (page: import("@playwright/test").Page, title: string) => page.locator(".rp-sec").filter({ has: page.getByRole("heading", { name: title }) });

test("the Report opens beside Settings and says what's done, waiting and next, by project and period", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seed(frank);
  const { data: conn } = await admin
    .from("instagram_connections")
    .insert({ client_id: frank.clientId, ig_user_id: "17841400000000238", username: "e2e_report", connected_by_name: "E2E Staff" })
    .select("id")
    .single();
  await admin.from("instagram_daily_counts").insert(
    Array.from({ length: 20 }, (_, i) => ({
      connection_id: conn!.id,
      client_id: frank.clientId,
      on_date: from(i - 20).slice(0, 10),
      followers_count: 4000 + i * 12,
    })),
  );
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.locator(".tray.actions").getByRole("link", { name: "Report" }).click();
  await expect(page.getByRole("heading", { name: "E2E Test Client Report" })).toBeVisible();
  await expect(page.locator(".crumb")).toContainText("Report");

  // This project alone to begin with.
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("1");
  await expect(tile(page, "Delivered").locator(".an-hint")).toHaveText("1 in the 30 days before");
  await expect(tile(page, "Waiting on the client").locator(".n")).toHaveText("1");
  await expect(tile(page, "Waiting on the client").locator(".an-hint")).toHaveText("1 past the planned date");
  await expect(tile(page, "Coming up").locator(".n")).toHaveText("2");
  await expect(tile(page, "Instagram followers").locator(".n")).toHaveText("+228");
  await expect(section(page, "What We Delivered").getByRole("link", { name: "See on Instagram" })).toHaveAttribute("href", "https://www.instagram.com/p/REPORT/");
  await expect(section(page, "Waiting on the Client")).toContainText("With Them Late");
  // Sent back is the team's, and said as the client would hear it.
  await expect(section(page, "What’s Next").locator("li").filter({ hasText: "Sent Back" })).toContainText("In progress");
  await expect(section(page, "What’s Next").locator("li").filter({ hasText: "Ready To Go" })).toContainText("Approved");

  // The chart's figures, by the arrow keys.
  const plot = page.locator(".rp-plot");
  await plot.focus();
  await expect(page.locator(".rp-tip b")).toHaveText("4,228");
  await plot.press("ArrowLeft");
  await expect(page.locator(".rp-tip b")).toHaveText("4,216");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/report.png`, fullPage: true });

  // All of the client's work.
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "All projects" });
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("2");
  await expect(section(page, "What We Delivered")).toContainText("E2E Website");
  // Website work alone: nothing of Instagram's.
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "E2E Website" });
  await expect(tile(page, "Delivered").locator(".n")).toHaveText("1");
  await expect(page.getByRole("heading", { name: "Instagram Growth" })).toHaveCount(0);
  await expect(tile(page, "Instagram followers")).toHaveCount(0);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/report-web.png` });

  // A month sets a client's posts against their contract.
  await admin.from("client_preferences").upsert({ client_id: frank.clientId, contracted_posts_per_month: 15 }, { onConflict: "client_id" });
  await page.reload();
  await page.getByLabel("Project", { exact: true }).selectOption({ label: "All projects" });
  await page.getByLabel("Period", { exact: true }).selectOption({ index: 3 });
  await expect(tile(page, "Delivered").locator(".an-hint")).toHaveText(/^\d of 15 posts in the contract$/);
});

test("the notes are closed at first, save, and are the team's only; so is the Report", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  await expect(page.getByText("Nothing delivered in this period.")).toBeVisible();
  await expect(page.getByLabel("Notes for the call")).toHaveCount(0);
  await page.getByRole("button", { name: "Show Notes" }).click();
  await page.getByLabel("Notes for the call").fill("Ask about the spring launch.");
  await page.getByLabel("Notes for the call").blur();
  await expect(page.locator(".rp-notes .saved-tick")).toContainText("Saved");
  const { data: row } = await admin.from("client_report_notes").select("body, agency_id, updated_by").eq("client_id", frank.clientId).single();
  expect(row!.body).toBe("Ask about the spring launch.");
  expect(row!.agency_id).toBe(frank.agencyId);
  expect(row!.updated_by).not.toBeNull();
  await page.reload();
  await expect(page.getByRole("button", { name: "Show Notes" })).toBeVisible();
  await expect(page.getByText("Ask about the spring launch.")).toHaveCount(0);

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
  // And the rows themselves, through the client's own session.
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("client_report_notes").select("body").eq("client_id", frank.clientId)).data).toEqual([]);
  expect((await c.from("client_report_notes").upsert({ client_id: frank.clientId, body: "x" })).error).not.toBeNull();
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
  if (process.env.SHOT_DIR) {
    await page.screenshot({ path: `${process.env.SHOT_DIR}/report-phone.png`, fullPage: true });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${process.env.SHOT_DIR}/project-phone.png` });
  }
});
