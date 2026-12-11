import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL } from "./fixtures";

// Live Date (phase208, decided directly 11 Dec 2026): Paid Campaign's
// column, the post's one live date, entered by the team for what Frank
// can't find itself (Meta and YouTube ads). Any other project only if
// added.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const headerKeys = (page: Page) =>
  page.locator(".tbl thead th[data-col-key]").evaluateAll((ths) => ths.map((th) => th.getAttribute("data-col-key")));

async function newProject(page: Page, clientId: string, name: string, type: string) {
  await page.goto(`${APP_URL}/clients/${clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", name);
  await page.locator("#newType").selectOption({ label: type });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);
  return page.url().match(/projects\/([^/?]+)/)![1];
}

test("a Paid Campaign's Live Date is entered in the post's window and shows in its table; a Social Media project has none", async ({ page, frank }) => {
  test.setTimeout(150_000);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const projectId = await newProject(page, frank.clientId, "Live Date Campaign", "Paid Campaign");
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: post } = await admin
    .from("creatives")
    .insert({ project_id: projectId, name: "Ad one", format: "meta_feed", formats: ["meta_feed"], stage: 4, scheduled_at: new Date().toISOString(), created_by: staffId })
    .select("id")
    .single();
  await page.reload();
  await expect(page.locator(".tbl thead")).toBeVisible({ timeout: 20_000 });
  // Paid Campaign's columns, in order, names as they were.
  expect((await headerKeys(page)).filter((k) => !k!.startsWith("cx:"))).toEqual([
    "week", "date", "day", "liveDate", "language", "creative", "type", "status", "artwork", "concept",
    "notes", "voiceover", "imageOnText", "captionA", "captionB", "captionC", "headlineA", "headlineB", "headlineC", "headlineD", "headlineE",
    "approach", "internalFeedback", "clientFeedback", "lead",
  ]);
  // Approved, it asks for one; the window opens at it.
  await page.getByRole("button", { name: "Add Live Date" }).click();
  const field = page.locator("#nbLive");
  await expect(field).toBeFocused({ timeout: 10_000 });
  await field.click();
  await page.locator(".cal-day:not(.out)", { hasText: /^10$/ }).first().click();
  await page.locator(".modal").getByRole("button", { name: "Update", exact: true }).last().click();
  await expect
    .poll(async () => (await admin.from("post_live_dates").select("source, live_at").eq("creative_id", post!.id).maybeSingle()).data)
    .toMatchObject({ source: "entered" });
  const { data: row } = await admin.from("post_live_dates").select("live_at").eq("creative_id", post!.id).single();
  expect(new Date(row!.live_at).getUTCDate()).toBe(10);
  await page.keyboard.press("Escape");
  await expect(page.locator(".tbl tbody td").filter({ hasText: /^10 \w{3} \d{2}$/ })).toHaveCount(1);

  // Leaving Live doesn't take an entered date away.
  await admin.from("creatives").update({ stage: 5 }).eq("id", post!.id);
  await admin.from("creatives").update({ stage: 4 }).eq("id", post!.id);
  expect((await admin.from("post_live_dates").select("source").eq("creative_id", post!.id).single()).data!.source).toBe("entered");

  // Any other type: no Live Date.
  await newProject(page, frank.clientId, "Live Date Social", "Social Media");
  await expect(page.locator(".tbl thead, .empty").first()).toBeVisible({ timeout: 20_000 });
  expect(await page.locator('.tbl thead th[data-col-key="liveDate"]').count()).toBe(0);
});

test("only the team sets a live date, and not over one Frank found on Instagram", async ({ frank }) => {
  // A client, signed in, is refused.
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  await client.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const refused = await client.rpc("set_post_live_date", { p_creative_id: frank.creativeId, p_on: "2026-12-10" });
  expect(refused.error?.code).toBe("42501");
  expect((await admin.from("post_live_dates").select("creative_id").eq("creative_id", frank.creativeId)).data).toEqual([]);

  // The team, signed in, sets and clears one.
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  expect((await staff.rpc("set_post_live_date", { p_creative_id: frank.creativeId, p_on: "2026-12-10" })).error).toBeNull();
  expect((await admin.from("post_live_dates").select("source").eq("creative_id", frank.creativeId).single()).data!.source).toBe("entered");
  expect((await staff.rpc("set_post_live_date", { p_creative_id: frank.creativeId, p_on: null })).error).toBeNull();
  expect((await admin.from("post_live_dates").select("creative_id").eq("creative_id", frank.creativeId)).data).toEqual([]);

  // Found on Instagram: kept.
  await admin.from("post_live_dates").insert({ creative_id: frank.creativeId, agency_id: frank.agencyId, live_at: "2026-12-01T09:00:00Z", source: "instagram", instagram_media_id: `e2e-${Date.now()}` });
  const kept = await staff.rpc("set_post_live_date", { p_creative_id: frank.creativeId, p_on: "2026-12-10" });
  expect(kept.error?.code).toBe("22023");
  expect((await admin.from("post_live_dates").select("live_at").eq("creative_id", frank.creativeId).single()).data!.live_at).toContain("2026-12-01");
});
