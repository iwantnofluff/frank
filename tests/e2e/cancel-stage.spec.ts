import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, openFilters } from "./fixtures";

// 7. Cancel (phase255, direct instruction): a stage of its own after Live,
// in black, seen by the client too, and never counted as approved or live.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const shot = async (page: import("@playwright/test").Page, name: string) => {
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/${name}.png` });
};

test("the team cancels a post from the table; the client sees it cancelled; it's off links, feeds and counts; it comes back approved", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const approvedAt = "2026-01-02T10:00:00+00:00";
  await admin
    .from("creatives")
    .update({ stage: 5, approved_at: approvedAt, approved_by_name: "Priya", scheduled_at: new Date().toISOString() })
    .eq("id", frank.creativeId);
  const now = async () => (await admin.from("creatives").select("stage, approved_at, approved_by_name").eq("id", frank.creativeId).single()).data!;

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const pill = page.getByRole("button", { name: "Status of E2E Test Creative" });
  await expect(pill).toHaveText("5. Approved", { timeout: 20_000 });
  await page.waitForLoadState("networkidle");
  await pill.click();
  await shot(page, "menu");
  await page.getByRole("listbox").getByRole("option", { name: "7. Cancel", exact: true }).click();
  await expect(pill).toHaveText("7. Cancel");
  await expect(pill).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(page.locator("tr[data-row].is-cancelled")).toHaveCount(1);
  await expect(page.locator(".callegend")).toContainText("7. Cancel");
  expect((await now()).stage).toBe(7);
  await shot(page, "table");

  // Left out from Filters, like any stage.
  await openFilters(page);
  await page.getByRole("button", { name: "Status", exact: true }).click();
  const pop = page.getByRole("dialog", { name: "Statuses" });
  await pop.getByRole("checkbox", { name: "7. Cancel" }).click();
  await shot(page, "filter");
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("tr[data-row]")).toHaveCount(0);

  // Not a count on the client's page: not approved, late or in a stage.
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  const project = page.getByRole("link", { name: /E2E Test Project/ }).first();
  await expect(project.locator(".stagecount").first()).toHaveText("0", { timeout: 20_000 });
  expect(await project.locator(".stagecount").allTextContents()).toEqual(["0", "0", "0", "0", "0"]);

  // The client: the same black pill, not a button, and no table row lost.
  const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const client = await other.newPage();
  await frank.loginAsClient(client);
  await client.goto(`${APP_URL}/projects/${frank.projectId}`);
  const row = client.locator("tr[data-row]", { hasText: "E2E Test Creative" });
  await expect(row.locator("span.stg")).toHaveText("7.Cancel", { timeout: 20_000 });
  await expect(row.locator("span.stg")).toHaveCSS("background-color", "rgb(0, 0, 0)");
  await expect(row).toHaveClass(/is-cancelled/);
  await shot(client, "client");
  await other.close();

  // On no review link, the whole project's included, nor in its feed.
  const token = await frank.createSharedLink({ canApprove: true });
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const { data: feed, error: feedError } = await anon.rpc("get_shared_review_feed", { p_token: token });
  expect(feedError).toBeNull();
  expect(feed).toEqual({ status: "ok", feed: [] });
  const { data: review } = await anon.rpc("get_shared_review", { p_token: token });
  expect(JSON.stringify(review)).not.toContain(frank.creativeId);

  // Back to Approved: still approved as it was, with nothing said twice.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(pill).toHaveText("7. Cancel", { timeout: 20_000 });
  await shot(page, "post");
  await pill.click();
  await page.getByRole("listbox").getByRole("option", { name: "5. Approved", exact: true }).click();
  await expect(pill).toHaveText("5. Approved");
  expect(await now()).toEqual({ stage: 5, approved_at: approvedAt, approved_by_name: "Priya" });
  expect((await admin.from("comments").select("id").eq("creative_id", frank.creativeId)).data).toEqual([]);
});

test("cancelling skips the Concept's approval, and a post cancelled there comes back to Concept first", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const id = await frank.createCreativeAtStage(1, "Never Approved");
  await admin.from("creatives").update({ scheduled_at: new Date().toISOString() }).eq("id", id);
  const stage = async () => (await admin.from("creatives").select("stage").eq("id", id).single()).data!.stage;
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${id}`);
  const pill = page.getByRole("button", { name: "Status of Never Approved" });
  await expect(pill).toHaveText("1. Concept", { timeout: 20_000 });
  const pick = async (name: string) => {
    await pill.click();
    await page.getByRole("listbox").getByRole("option", { name, exact: true }).click();
  };
  await pick("7. Cancel");
  await expect(pill).toHaveText("7. Cancel");
  await expect(page.getByText("Approve the Concept first?")).toHaveCount(0);
  await pick("4. Client Review");
  await expect(page.getByText("Its Concept was never approved. Move it back to Concept first")).toBeVisible();
  expect(await stage()).toBe(7);
  await pick("1. Concept");
  await expect(pill).toHaveText("1. Concept");
  expect(await stage()).toBe(1);

  // Nor around it, without approval rights, straight through the database:
  // they can cancel it, and put it back in Concept, but no further.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { error: offError } = await admin
    .from("project_approvers")
    .upsert({ project_id: frank.projectId, user_id: staffId, can_approve: false }, { onConflict: "project_id,user_id" });
  expect(offError).toBeNull();
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const move = async (to: number) => (await staff.from("creatives").update({ stage: to }).eq("id", id).select("id")).error?.message;
  expect(await move(7)).toBeUndefined();
  expect(await stage()).toBe(7);
  expect(await move(2)).toContain("approval rights");
  expect(await move(5)).toContain("approval rights");
  expect(await move(1)).toBeUndefined();
});
