import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, openFilters } from "./fixtures";

// A status can hide its posts (phase143); none does from the start, now
// Cancel is a stage (phase255, cancel-stage.spec.ts). Its posts are left out of the table and the dashboard's counts; Show Hidden in the status
// filter brings them back; turning the status's switch off in Settings →
// Statuses (phase151) shows them again.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("a post on a hiding status is hidden from the table and the counts, Show Hidden brings it back, and the switch can be turned off", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const list = (await admin.from("stage_statuses").select("id, label, hides_post").eq("agency_id", frank.agencyId)).data!;
  expect(list.filter((s) => s.hides_post)).toEqual([]);
  const { data: made, error } = await admin
    .from("stage_statuses")
    .insert({ agency_id: frank.agencyId, stage: 3, label: "Parked", position: 3, hides_post: true })
    .select("id")
    .single();
  if (error) throw error;
  const parked = made.id;
  await admin.from("creatives").update({ stage: 3, scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
  const { data: set } = await admin.from("creatives").update({ status_id: parked }).eq("id", frank.creativeId).select("status_id").single();
  expect(set!.status_id).toBe(parked);

  // The dashboard's counts, as the team member asks for them.
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const counted = async () => ((await staff.rpc("creative_stage_counts")).data ?? []).reduce((n: number, r: { n: number }) => n + Number(r.n), 0);
  expect(await counted()).toBe(0);

  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "owner" }).eq("user_id", staffId).eq("agency_id", frank.agencyId);
  // Wide enough for the filters themselves (below 1,600px they're in the
  // Filters button, narrow-window.spec.ts).
  await page.setViewportSize({ width: 1680, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const row = page.locator("tr[data-row]", { hasText: "E2E Test Creative" });
  await expect(page.getByText("Nothing scheduled")).toBeVisible({ timeout: 20_000 });
  await expect(row).toHaveCount(0);

  // Show Hidden: back, until it's unticked.
  await openFilters(page);
  const filterBtn = page.getByRole("button", { name: "Status", exact: true });
  await expect(filterBtn).toHaveText("All Statuses");
  await filterBtn.click();
  const pop = page.getByRole("dialog", { name: "Statuses" });
  await pop.getByRole("checkbox", { name: "Show Hidden" }).click();
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(filterBtn).toHaveText("All Statuses + Hidden");
  await expect(row).toHaveCount(1);
  await expect(row.locator(".stagepill, .pillsel, button").filter({ hasText: "3d. Parked" }).first()).toBeVisible();
  await openFilters(page);
  await filterBtn.click();
  await pop.getByRole("checkbox", { name: "Show Hidden" }).click();
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Nothing scheduled")).toBeVisible();

  // Its switch off in Settings → Statuses (phase151): the post shows
  // again, and is counted.
  await page.goto(`${APP_URL}/settings/general/statuses`);
  const parkedRow = page.getByRole("group", { name: "Internal Review" }).locator(".ps-row", { has: page.getByLabel("Name of Parked") });
  const sw = parkedRow.getByRole("checkbox", { name: "Hides its posts" });
  await expect(sw).toBeChecked();
  // It flips once saved, as the other Settings controls do.
  await sw.click();
  await expect(sw).not.toBeChecked();
  await expect.poll(async () => (await admin.from("stage_statuses").select("hides_post").eq("id", parked).single()).data!.hides_post).toBe(false);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(row).toHaveCount(1, { timeout: 20_000 });
  expect(await counted()).toBe(1);
});
