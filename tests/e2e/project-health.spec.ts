import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A project's health for the month shown (decided directly, 14 Dec 2026):
// one score out of 100 beside the month, the team's only, its parts on
// hover, each against the workspace's posts that month (75 is level).
// Finished means approved; on time, approved by the post's date. Seeded in
// last month, so every post is due whatever today is.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("a project's health for a month, against the workspace's", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const now = new Date();
  const day = (n: number) => new Date(now.getFullYear(), now.getMonth() - 1, n, 12).toISOString();
  const { data: other, error } = await admin.from("projects").insert({ client_id: frank.clientId, name: "Other Project", delivery: "scheduled" }).select("id").single();
  expect(error).toBeNull();
  const mk = async (projectId: string, name: string, stage: number, planned: number, approved: number | null) => {
    const { data: c } = await admin.from("creatives").insert({ project_id: projectId, name, format: "ig_feed", stage: 1, created_by: staffId, scheduled_at: day(planned) }).select("id").single();
    await admin.from("creatives").update({ stage, approved_at: approved ? day(approved) : null, created_at: day(1) }).eq("id", c!.id);
  };
  try {
    // Ours: one approved on time, one late, one never approved.
    await mk(frank.projectId, "Ours on time", 5, 8, 6);
    await mk(frank.projectId, "Ours late", 5, 8, 11);
    await mk(frank.projectId, "Ours missed", 3, 9, null);
    // The other project's three, all on time: the workspace is 4 of 6.
    for (const n of [1, 2, 3]) await mk(other!.id, `Other ${n}`, 5, 8, 6);

    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Previous", exact: true }).click({ timeout: 20_000 });
    const pill = page.locator(".health-pill");
    // On time 33% against 67% scores 50; the rest level at 75; nothing was
    // sent to the client, so Sent ahead isn't counted: (50×40 + 75×35) / 75.
    await expect(pill).toHaveText("Health 62", { timeout: 20_000 });
    // Under the Notifications panel, not showing through it (reported
    // directly, 24 Dec 2026): whatever is on top at the pill is the panel's.
    await page.getByRole("button", { name: "Notifications" }).click();
    const bell = page.getByRole("dialog", { name: "Notifications" });
    await expect(bell).toBeVisible();
    const over = await pill.evaluate((el) => {
      const panel = document.querySelector<HTMLElement>(".notif")!;
      const p = panel.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      const x = Math.max(b.left, p.left) + 4;
      const y = b.top + b.height / 2;
      return { overlaps: x < b.right && x < p.right && y > p.top && y < p.bottom, top: panel.contains(document.elementFromPoint(x, y)) };
    });
    expect(over).toEqual({ overlaps: true, top: true });
    await page.keyboard.press("Escape");
    await expect(bell).toBeHidden();
    await expect(pill).toHaveClass(/fair/);
    await page.locator(".health").hover();
    const card = page.locator(".health-card");
    await expect(card).toBeVisible();
    // At the header's right, after Settings (direct instruction, 14 Dec 2026).
    const gear = (await page.getByRole("button", { name: "Settings", exact: true }).boundingBox())!;
    const at = (await pill.boundingBox())!;
    expect(at.x).toBeGreaterThan(gear.x);
    expect(Math.abs(at.y + at.height / 2 - (gear.y + gear.height / 2))).toBeLessThan(6);
    const box = (await card.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    await page.waitForTimeout(400);
    await expect(card).toContainText("3 posts planned, 3 due so far, 1 approved on time");
    // Headed by the project's name, not "This" (direct instruction, 14 Dec 2026).
    await expect(card.locator(".health-name")).toHaveText("E2E Test Project");
    await expect(card.locator(".health-row", { hasText: "Approved on time" })).toContainText(/33%\s*67%\s*50/);
    await expect(card.locator(".health-row", { hasText: "Sent ahead" })).toHaveClass(/health-none/);

    // The other project, better than the workspace: green.
    await page.goto(`${APP_URL}/projects/${other!.id}`);
    await page.getByRole("button", { name: "Previous", exact: true }).click({ timeout: 20_000 });
    await expect(pill).toHaveText("Health 88", { timeout: 20_000 });
    await expect(pill).toHaveClass(/good/);

    // Not a client's.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const c = await ctx.newPage();
    await frank.loginAsClient(c);
    await c.goto(`${APP_URL}/projects/${frank.projectId}`);
    await c.getByRole("button", { name: "Previous", exact: true }).click({ timeout: 20_000 });
    await c.waitForTimeout(1500);
    await expect(c.locator(".health")).toHaveCount(0);
    await ctx.close();
  } finally {
    await admin.from("creatives").delete().eq("project_id", other!.id);
    await admin.from("projects").delete().eq("id", other!.id);
  }
});

// Each project's health this month on the client's page (direct
// instruction, 18 Dec 2026): a Health column for the team, the number in
// its pill with its parts on hover, a dash for a month with nothing
// planned; no column for a client.
test("each project's health on the client's page", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), 15, 12).toISOString();
  const { data: other, error } = await admin.from("projects").insert({ client_id: frank.clientId, name: "Quiet Project", delivery: "scheduled" }).select("id").single();
  expect(error).toBeNull();
  try {
    await admin.from("creatives").insert({ project_id: frank.projectId, name: "This month's", format: "ig_feed", stage: 1, created_by: staffId, scheduled_at: mid });

    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP_URL}/clients/${frank.clientId}`);
    const head = page.locator(".crow.head");
    await expect(head).toContainText("Health", { timeout: 20_000 });
    const ours = page.locator(".crow", { hasText: "E2E Test Project" });
    const pill = ours.locator(".health-pill");
    await expect(pill).toHaveText(/^(\d+|—)$/, { timeout: 20_000 });
    await ours.locator(".health").hover();
    const card = ours.locator(".health-card");
    await expect(card).toBeVisible();
    await expect(card).toContainText("1 post planned");
    // Opening over the rows below, not cut off by the list.
    const box = (await card.boundingBox())!;
    expect(box.height).toBeGreaterThan(150);
    // Nothing planned this month: a dash, no pill.
    const quiet = page.locator(".crow", { hasText: "Quiet Project" });
    await expect(quiet.locator(".pjhealth")).toHaveText("—");
    await expect(quiet.locator(".health-pill")).toHaveCount(0);

    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const c = await ctx.newPage();
    await frank.loginAsClient(c);
    await c.goto(`${APP_URL}/clients/${frank.clientId}`);
    await expect(c.locator(".crow.head")).toBeVisible({ timeout: 20_000 });
    await c.waitForTimeout(1500);
    await expect(c.locator(".crow.head")).not.toContainText("Health");
    await expect(c.locator(".pjhealth")).toHaveCount(0);
    await ctx.close();
  } finally {
    await admin.from("creatives").delete().eq("project_id", frank.projectId).eq("name", "This month's");
    await admin.from("projects").delete().eq("id", other!.id);
  }
});

// Loading (reported directly, 25 Dec 2026): the header's Active dropdown
// showed for a moment before the table took it, and the score came in late,
// moving what's beside it. It still came after the table (reported
// directly, 26 Dec 2026): the server now sends it with the page.
test("nothing in the project's header flashes or moves while it loads", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), 15, 12).toISOString();
  await admin.from("creatives").insert({ project_id: frank.projectId, name: "This month's", format: "ig_feed", stage: 1, created_by: staffId, scheduled_at: mid });
  const hold = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let scored = 0;
  await page.route(/\/rest\/v1\/creatives\?/, async (route) => {
    const health = route.request().url().includes("is_sample");
    if (health) scored++;
    await hold(health ? 4000 : 1500);
    await route.continue();
  });
  await page.addInitScript(() => {
    const w = window as unknown as { __seen: boolean };
    w.__seen = false;
    const look = () => {
      if (document.querySelector(".hdr-acts select.sort")) w.__seen = true;
      requestAnimationFrame(look);
    };
    look();
  });
  // The server's page and the browser's first agree.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(page.locator(".projpage table").first()).toBeVisible({ timeout: 20_000 });
  // The table's here, and so is the score, though the browser's own reading
  // of the workspace's posts would take four seconds.
  const pill = page.locator(".health-pill");
  expect(await pill.textContent()).toMatch(/^Health \d+$/);
  const tray = page.locator(".hdr-acts .tray");
  const before = (await tray.boundingBox())!;
  const sent = await pill.textContent();
  expect(await page.evaluate(() => (window as unknown as { __seen: boolean }).__seen)).toBe(false);
  expect(errors).toEqual([]);
  // Only the months either side are read by the browser, ahead.
  await expect.poll(() => scored).toBe(2);
  // The browser's own scoring, back on this month, agrees with it.
  await page.waitForTimeout(4500);
  expect(Math.abs((await tray.boundingBox())!.x - before.x)).toBeLessThanOrEqual(3);
  await page.unroute(/\/rest\/v1\/creatives\?/);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await expect(page.locator(".crow", { hasText: "E2E Test Project" }).locator(".health-pill")).toHaveText(sent!.replace("Health ", ""), { timeout: 20_000 });
});
