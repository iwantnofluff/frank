import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A project table's Sort (direct instruction, 15 Dec 2026): Planned Date
// (the default, in weeks), Post Name or Status (the month as one list, no
// weeks), either way round, from a Sort button beside Filters or the
// columns' own headings. Saved with a view. Other Content's the same, by
// Due Date and Asset Name.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("the table sorts by date, name or status, and a view keeps it", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const now = new Date();
  const day = (n: number) => new Date(now.getFullYear(), now.getMonth(), n, 12).toISOString();
  for (const [name, stage, d] of [["Charlie post", 4, 3], ["alpha post", 2, 20], ["Bravo post", 1, 10], ["post 10", 5, 25], ["post 9", 3, 15]] as const) {
    const id = await frank.createCreativeAtStage(stage, name);
    await admin.from("creatives").update({ scheduled_at: day(d), stage }).eq("id", id);
  }
  await admin.from("creatives").update({ scheduled_at: day(28) }).eq("id", frank.creativeId);
  // Next month's post: never in this month's list, however it's sorted.
  const later = await frank.createCreativeAtStage(2, "Next month post");
  await admin.from("creatives").update({ scheduled_at: new Date(now.getFullYear(), now.getMonth() + 1, 5, 12).toISOString() }).eq("id", later);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  // This month, which in its last week isn't the one it opens on.
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  await page.waitForSelector(".tblwrap");
  const names = () => page.locator(".tbl tbody .pname").allTextContents();

  // By date, in weeks.
  expect(await names()).toEqual(["Charlie post", "Bravo post", "post 9", "alpha post", "post 10", "E2E Test Creative"]);
  await expect(page.locator(".wkband").first()).toBeVisible();
  // Planned Date's heading shows it's sorted already.
  const arrow = (label: string) => page.locator("th .th-sort", { hasText: label }).locator("svg");
  await expect(arrow("Planned Date")).toHaveAttribute("data-dir", "asc");
  // The others, both ways: they can be sorted by.
  await expect(arrow("Post Name")).toHaveAttribute("data-dir", "none");
  await expect(arrow("Post Name")).toBeVisible();
  await expect(arrow("Status")).toHaveAttribute("data-dir", "none");

  // The menu: Planned Date, Earliest, picked; another row's two choices
  // only on hover.
  await page.getByRole("button", { name: /^Sort(, some on)?$/ }).click();
  await expect(page.getByRole("button", { name: "Planned Date, Earliest first" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Planned Date, Latest first" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Status, Concept first" })).toBeHidden();
  await page.locator(".sortpop-opt", { hasText: "Status" }).hover();
  await expect(page.getByRole("button", { name: "Status, Concept first" })).toBeVisible();
  await page.keyboard.press("Escape");

  // Post Name's heading: A to Z, numbers in order, one list; again, Z to A.
  await page.locator("th .th-sort", { hasText: "Post Name" }).click();
  await expect(page.locator(".wkband")).toHaveCount(0);
  await expect(arrow("Post Name")).toHaveAttribute("data-dir", "asc");
  await expect(arrow("Planned Date")).toHaveAttribute("data-dir", "none");
  expect(await names()).toEqual(["alpha post", "Bravo post", "Charlie post", "E2E Test Creative", "post 9", "post 10"]);
  await page.locator("th .th-sort", { hasText: "Post Name" }).click();
  expect(await names()).toEqual(["post 10", "post 9", "E2E Test Creative", "Charlie post", "Bravo post", "alpha post"]);

  // Status from the Sort menu: Concept first.
  await page.getByRole("button", { name: /^Sort(, some on)?$/ }).click();
  await page.locator(".sortpop-opt", { hasText: "Status" }).hover();
  await page.getByRole("button", { name: "Status, Concept first" }).click();
  await page.keyboard.press("Escape");
  expect(await names()).toEqual(["Bravo post", "alpha post", "post 9", "Charlie post", "E2E Test Creative", "post 10"]);

  // A change to the view: saved with it, and back sorted on opening it.
  await page.click('.split button:has-text("Save View")');
  await page.fill("#viewName", "By Status");
  await page.click('.scrim button:has-text("Save")');
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "By Status" })).toBeVisible();
  const { data: saved } = await admin.from("calendar_views").select("filters").eq("name", "By Status").single();
  expect((saved!.filters as { sort?: unknown }).sort).toEqual({ key: "status", dir: "asc" });
  await page.locator(".vtab", { hasText: "Main" }).click();
  await expect(page.locator(".wkband").first()).toBeVisible();
  await page.locator(".vtab", { hasText: "By Status" }).click();
  await expect(page.locator(".wkband")).toHaveCount(0);
  expect(await names()).toEqual(["Bravo post", "alpha post", "post 9", "Charlie post", "E2E Test Creative", "post 10"]);
});

test("Other Content's table sorts by Asset Name", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const projectId = await frank.createContinuousProject();
  const now = new Date();
  const due = (n: number) => new Date(now.getFullYear(), now.getMonth(), n).toISOString().slice(0, 10);
  for (const [name, d] of [["Zebra flyer", 3], ["apple banner", 20], ["Mango poster", 10]] as const) {
    await frank.createContinuousCreative(projectId, { name, stage: 2, dueOn: due(d) });
  }
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${projectId}`);
  await page.waitForSelector(".tblwrap");
  const names = () => page.locator(".tbl tbody .pname").allTextContents();
  expect(await names()).toEqual(["Zebra flyer", "Mango poster", "apple banner"]);
  await page.locator("th .th-sort", { hasText: "Asset Name" }).click();
  expect(await names()).toEqual(["apple banner", "Mango poster", "Zebra flyer"]);
  await page.getByRole("button", { name: /^Sort(, some on)?$/ }).click();
  await expect(page.locator(".sortpop-opt")).toHaveText(["Due Date", "Asset Name", "Status"]);
});
