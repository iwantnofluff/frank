import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Pinning a view (phase216, decided directly 12 Dec 2026): Pin View in a
// view's ⋯ menu. Mine alone, one per project: first in the tabs, before
// Main Table, with a pin, and where the table opens in a new browser tab;
// a tab already on another view stays on it.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test("a pinned view goes first and opens the table, for whoever pinned it", async ({ page, context, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const make = async (name: string) => {
    const { data, error } = await admin
      .from("calendar_views")
      .insert({ agency_id: frank.agencyId, table_type: "scheduled", project_id: frank.projectId, name, column_order: [], created_by: staffId })
      .select("id")
      .single();
    if (error) throw error;
    await admin.from("calendar_view_projects").insert({ view_id: data.id, project_id: frank.projectId, agency_id: frank.agencyId });
    return data.id as string;
  };
  await make("Alpha View");
  const beta = await make("Beta View");

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const tabs = page.locator(".viewbar .vtab");
  await expect(tabs).toHaveText(["Main Table", "Alpha View", "Beta View"], { timeout: 20_000 });

  // Pinned from its menu: first, with its pin.
  await page.getByRole("tab", { name: "Beta View" }).click();
  await page.getByRole("tab", { name: "Beta View" }).getByTitle("View options").click();
  await page.getByRole("button", { name: "Pin View" }).click();
  await expect(tabs).toHaveText(["Beta View", "Main Table", "Alpha View"]);
  await expect(tabs.first().locator(".vtab-pin")).toBeVisible();
  const pins = async () => (await admin.from("pinned_views").select("user_id, view_id, agency_id").eq("project_id", frank.projectId)).data;
  await expect.poll(pins).toEqual([{ user_id: staffId, view_id: beta, agency_id: frank.agencyId }]);

  // A new browser tab opens on it.
  const fresh = await context.newPage();
  await fresh.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(fresh.getByRole("tab", { name: "Beta View" })).toHaveAttribute("aria-selected", "true", { timeout: 20_000 });
  // One already on Main Table stays there.
  await fresh.getByRole("tab", { name: "Main Table" }).click();
  await fresh.reload();
  await expect(fresh.getByRole("tab", { name: "Main Table" })).toHaveAttribute("aria-selected", "true", { timeout: 20_000 });
  await fresh.close();

  // Not the client's to see or set.
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await client.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await client.from("pinned_views").select("view_id")).data ?? []).toEqual([]);
  const clientId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
  expect((await client.from("pinned_views").insert({ user_id: clientId, project_id: frank.projectId, view_id: beta })).error).not.toBeNull();

  // Unpinned: back in its place.
  await page.getByRole("tab", { name: "Beta View" }).getByTitle("View options").click();
  await page.getByRole("button", { name: "Unpin View" }).click();
  await expect(tabs).toHaveText(["Main Table", "Alpha View", "Beta View"]);
  await expect(page.locator(".vtab-pin")).toHaveCount(0);
  await expect.poll(pins).toEqual([]);
});
