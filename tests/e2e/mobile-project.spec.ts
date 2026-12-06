import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A project on a phone (direct instruction): its posts as cards, a month at
// a time, its caption one line until See more, with Copy Caption, Final
// Asset for the team, See Post, and Approve Concept while one waits.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const CAPTION = "Nobody misses on purpose.\n\nThey skip the part where you work out what you're aiming at.";
const LINK = "https://drive.google.com/drive/folders/e2e-mobile-project";

// This month, so the cards open on it.
const thisMonth = (day: number) => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), day, 10).toISOString();
};

test("on a phone the team sees the month's posts as cards: copy, Final Asset, approve, open", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await admin.from("creatives").update({ scheduled_at: thisMonth(2) }).eq("id", frank.creativeId);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: CAPTION });
  await admin.from("creative_asset_links").insert({ creative_id: frank.creativeId, url: LINK });
  const concept = await frank.createCreativeAtStage(1, "Concept Waiting");
  await admin.from("creatives").update({ concept: "Rain on the window", scheduled_at: thisMonth(3) }).eq("id", concept);

  await frank.loginAsStaff(page);
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const cards = page.locator(".mproj-card");
  await expect(cards).toHaveCount(2, { timeout: 20_000 });
  // No table, and in date order.
  await expect(page.locator(".tbl")).toHaveCount(0);
  await expect(cards.first()).toContainText("E2E Test Creative");
  await expect(cards.nth(1)).toContainText("Concept Waiting");

  const first = cards.first();
  // One line of the caption until See more, and no comments here.
  const caption = first.locator(".mproj-cap");
  const oneLine = (await caption.boundingBox())!.height;
  await first.getByRole("button", { name: "See more" }).click();
  expect((await caption.boundingBox())!.height).toBeGreaterThan(oneLine * 2);
  await first.getByRole("button", { name: "See less" }).click();
  expect((await caption.boundingBox())!.height).toBeLessThan(oneLine + 2);
  await expect(page.locator(".feedback-note")).toHaveCount(0);
  // The name is no link: See Post opens it.
  await expect(first.getByRole("link", { name: "E2E Test Creative" })).toHaveCount(0);
  await first.getByRole("button", { name: "Copy Caption" }).click();
  await expect(first.getByRole("button", { name: "Copied" })).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(CAPTION);
  await expect(first.getByRole("link", { name: "Final Asset" })).toHaveAttribute("href", LINK);
  await expect(cards.nth(1).getByRole("link", { name: "Final Asset" })).toHaveCount(0);

  // Approve Concept moves it on.
  await cards.nth(1).getByRole("button", { name: "Approve Concept" }).click();
  await expect.poll(async () => (await admin.from("creatives").select("stage").eq("id", concept).single()).data!.stage).toBe(2);

  // Another month: none there.
  await page.getByRole("button", { name: "Next month" }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.getByText(/^No posts in /)).toBeVisible();
  await page.getByRole("button", { name: "Previous month" }).click();
  await expect(cards).toHaveCount(2);

  // The table's Filters (direct instruction, 6 Dec 2026), all but
  // Active/Archived: a platform with none of them, then only those with copy.
  const filters = page.getByRole("button", { name: "Filters", exact: true });
  await filters.click();
  const menu = page.getByRole("dialog", { name: "Filters" });
  for (const k of ["Status", "Language", "Platform", "Type", "Creatives", "Copy"]) await expect(menu.locator(".filters-k", { hasText: k })).toBeVisible();
  await expect(menu.locator(".filters-k", { hasText: "Posts" })).toHaveCount(0);
  expect((await menu.boundingBox())!.x).toBeGreaterThanOrEqual(0);
  await menu.getByLabel("Platform").selectOption("linkedin");
  await expect(cards).toHaveCount(0);
  await expect(page.getByText("Change the filters, or use the arrows to see another month.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Filters, some on" })).toBeVisible();
  await menu.getByLabel("Platform").selectOption("all");
  await menu.getByLabel("Copy").selectOption("yes");
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("E2E Test Creative");
  await menu.getByLabel("Copy").selectOption("all");
  await expect(cards).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  // See Post opens it.
  await first.getByRole("link", { name: "See Post" }).click();
  await page.waitForURL(`**/creatives/${frank.creativeId}`);
  await expect(page.locator(".mpost")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test("on a phone a client's cards have Add Feedback, and no Copy Caption or Final Asset", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  await admin.from("creatives").update({ scheduled_at: thisMonth(2) }).eq("id", frank.creativeId);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: CAPTION });
  await admin.from("creative_asset_links").insert({ creative_id: frank.creativeId, url: LINK });

  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const card = page.locator(".mproj-card", { hasText: "E2E Test Creative" });
  await expect(card).toBeVisible({ timeout: 20_000 });
  // Copy is the team's, as on the table (direct instruction).
  await expect(card.getByRole("button", { name: "Copy Caption" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Final Asset" })).toHaveCount(0);
  // Their stage shows, and isn't theirs to change.
  await expect(card.locator(".stg")).toBeVisible();
  await expect(card.getByRole("button", { name: /^Status of / })).toHaveCount(0);
  // In Client Review: Add Feedback, into the post's comment box.
  await admin.from("creatives").update({ stage: 4 }).eq("id", frank.creativeId);
  await page.reload();
  await card.getByRole("link", { name: "Add Feedback" }).click();
  await page.waitForURL(new RegExp(`/creatives/${frank.creativeId}$`));
  await expect(page.getByPlaceholder("Add a comment…")).toBeFocused({ timeout: 15_000 });
  await expect(page.getByPlaceholder("Add a comment…")).toBeInViewport();
});

test("on a phone an Other Content project's cards go by their due date", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const projectId = await frank.createContinuousProject();
  const dueOn = thisMonth(5).slice(0, 10);
  await frank.createContinuousCreative(projectId, { name: "Due This Month", stage: 2, dueOn });
  await frank.createContinuousCreative(projectId, { name: "No Due Date", stage: 2 });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${projectId}`);
  const cards = page.locator(".mproj-card");
  await expect(cards).toHaveCount(1, { timeout: 20_000 });
  await expect(cards.first()).toContainText("Due This Month");
});

test("on a phone Today goes to the latest day with a post, and the team moves a stage from its card", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const d = new Date();
  const last = new Date(d.getFullYear(), d.getMonth() - 1, 10, 10);
  await admin.from("creatives").update({ scheduled_at: last.toISOString() }).eq("id", frank.creativeId);
  const later = await frank.createCreativeAtStage(2, "Next Month Post");
  await admin
    .from("creatives")
    .update({ scheduled_at: new Date(d.getFullYear(), d.getMonth() + 1, 10, 10).toISOString() })
    .eq("id", later);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const short = (x: Date) => `${x.toLocaleString("en", { month: "short" })} ${x.getFullYear()}`;
  // Months by their first three letters.
  await expect(page.locator(".mproj-month b")).toHaveText(short(d), { timeout: 20_000 });
  await expect(page.locator(".mproj-card")).toHaveCount(0);
  // Nothing today or earlier this month: Today goes back to last month's post,
  // not on to next month's.
  await page.getByRole("button", { name: "Today" }).click();
  await expect(page.locator(".mproj-month b")).toHaveText(short(last));
  const card = page.locator(".mproj-card", { hasText: "E2E Test Creative" });
  await expect(card).toBeInViewport();

  // The pill opens every stage and status, as the table's does, within the screen.
  await card.getByRole("button", { name: "Status of E2E Test Creative" }).click();
  const list = page.getByRole("listbox", { name: "Status of E2E Test Creative" });
  const box = (await list.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await list.getByRole("option", { name: /^5\./ }).click();
  await expect
    .poll(async () => (await admin.from("creatives").select("stage").eq("id", frank.creativeId).single()).data!.stage)
    .toBe(5);
  await expect(card.getByRole("button", { name: "Status of E2E Test Creative" })).toContainText(/^5\./);
});
