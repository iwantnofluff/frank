import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A table's own columns (direct instruction, 1 Dec 2026): adding one is a
// change to save, asked as Save View on the Main Table; one that
// was added can be deleted by an Owner or Admin, while the standard
// columns can only be hidden.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test.use({ viewport: { width: 1440, height: 900 } });

test("adding a column asks to save a new view; an added column can be deleted, the standard ones can't", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty", { timeout: 20_000 });

  await page.getByRole("button", { name: /^Columns/ }).click();
  const pop = page.locator(".colpop");
  await pop.getByRole("button", { name: "+ Add Column" }).click();
  await pop.getByLabel("Column name").fill("Shoot Notes");
  await pop.getByRole("button", { name: "Add", exact: true }).click();
  await expect(pop.getByLabel("Name of Shoot Notes")).toBeVisible({ timeout: 15_000 });
  const columnId = (await admin.from("custom_columns").select("id").eq("project_id", frank.projectId).eq("label", "Shoot Notes").single()).data!.id;
  // A change to save while the menu is still open, and asked on closing it.
  await expect(page.locator(".split", { hasText: "Save View" })).toBeVisible();
  await page.keyboard.press("Escape");
  const save = page.getByRole("dialog", { name: "Save As New View" });
  await expect(save).toBeVisible();
  await save.locator("#viewName").fill("With Notes");
  await save.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "With Notes" })).toBeVisible();
  const view = (await admin.from("calendar_views").select("column_order").eq("project_id", frank.projectId).eq("name", "With Notes").single()).data!;
  expect(view.column_order).toContain(`cx:${columnId}`);

  // Only the added column has a delete; the standard ones don't.
  await page.getByRole("button", { name: /^Columns/ }).click();
  await expect(pop.locator(".coled-x")).toHaveCount(1);
  await expect(pop.getByRole("button", { name: "Remove Shoot Notes" })).toBeVisible();
  // Made by: whoever added it, by name, and Frank for the rest (direct
  // instruction, 28 Dec 2026: it said "You" to whoever looked).
  await expect(pop.locator(".coled-by", { hasText: "E2E Staff" })).toHaveCount(1);
  await expect(pop.locator(".coled-by", { hasNotText: "Frank" })).toHaveCount(1);
  await expect(pop.locator(".coled-row", { has: page.locator(".coled-by", { hasText: "E2E Staff" }) }).locator(".coled-name")).toHaveValue("Shoot Notes");
  // Where each is in a post's window: Frank's fixed, the added one a picker.
  await expect(pop.locator(".coled-row", { has: page.getByLabel("Name of Caption/Copy") }).locator(".coled-place")).toHaveText("Content");
  await expect(pop.getByLabel("Where Shoot Notes shows in a post")).toHaveValue("other");
  await pop.getByRole("button", { name: "Remove Shoot Notes" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete Column?" });
  await expect(confirm).toContainText("Shoot Notes goes from this project's table for everyone");
  await confirm.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(confirm).toHaveCount(0);
  await expect.poll(async () => (await admin.from("custom_columns").select("id").eq("id", columnId)).data).toEqual([]);
  await expect(page.locator(".tbl th", { hasText: "Shoot Notes" })).toHaveCount(0);
});

// Reported directly: added and then deleted, a column left Save View
// showing though the table was as it started.
test("a column added then deleted leaves nothing to save", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty", { timeout: 20_000 });
  const save = page.locator(".split", { hasText: "Save View" });
  await expect(save).toHaveCount(0);
  await page.getByRole("button", { name: /^Columns/ }).click();
  const pop = page.locator(".colpop");
  await pop.getByRole("button", { name: "+ Add Column" }).click();
  await pop.getByLabel("Column name").fill("Gone Soon");
  await pop.getByRole("button", { name: "Add", exact: true }).click();
  await expect(pop.getByLabel("Name of Gone Soon")).toBeVisible({ timeout: 15_000 });
  await expect(save).toBeVisible();
  await pop.getByRole("button", { name: "Remove Gone Soon" }).click();
  await page.getByRole("dialog", { name: "Delete Column?" }).getByRole("button", { name: "Delete", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Delete Column?" })).toHaveCount(0);
  await expect(save).toHaveCount(0);
});

test("a User can't add or delete columns", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const { data: col } = await admin
    .from("custom_columns")
    .insert({ project_id: frank.projectId, key: `kept_${Date.now()}`, label: "Kept Column", type: "text", position: 0 })
    .select("id")
    .single();
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: m } = await admin.from("memberships").update({ role: "user" }).eq("user_id", staffId).eq("agency_id", frank.agencyId).select("id").single();
  await admin.from("staff_client_access").insert({ membership_id: m!.id, client_id: frank.clientId });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty", { timeout: 20_000 });
  await page.getByRole("button", { name: /^Columns/ }).click();
  const pop = page.locator(".colpop");
  await expect(pop.getByText("Kept Column")).toBeVisible();
  await expect(pop.locator(".coled-x")).toHaveCount(0);
  await expect(pop.getByRole("button", { name: "+ Add Column" })).toHaveCount(0);
  // The database refuses them too.
  const u = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await u.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data } = await u.from("custom_columns").delete().eq("id", col!.id).select("id");
  expect(data ?? []).toEqual([]);
});

test("Made by names whoever added a column, to everyone; one nobody is recorded for says so", async ({ page, frank }) => {
  const id = async (email: string) => (await admin.from("users").select("id").eq("email", email).single()).data!.id as string;
  const staffId = await id(frank.staffEmail);
  // Added by someone else, and one from before it was recorded. The first
  // is put in as theirs: the service role has nobody signed in.
  const other = await id(frank.clientEmail);
  const { error } = await admin.from("custom_columns").insert([
    { project_id: frank.projectId, key: "edition_a1", label: "Edition", type: "text", position: 0, created_by: other },
    { project_id: frank.projectId, key: "partners_a1", label: "Partners", type: "text", position: 1 },
  ]);
  expect(error).toBeNull();
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: /^Columns/ }).click();
  const by = (label: string) => page.locator(".coled-row", { has: page.getByLabel(`Name of ${label}`, { exact: true }) }).locator(".coled-by");
  await expect(by("Edition")).toHaveText("E2E Client User");
  await expect(by("Partners")).toHaveText("Not recorded");
  await expect(by("Status")).toHaveText("Frank");

  // A signed-in person's is always their own, whatever the browser says,
  // and nobody can put it in another's name after.
  const u = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  await u.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: mine } = await u.from("custom_columns").insert({ project_id: frank.projectId, key: "mine_a1", label: "Mine", type: "text", position: 2, created_by: other }).select("id, created_by").single();
  expect(mine!.created_by).toBe(staffId);
  const { data: after } = await u.from("custom_columns").update({ created_by: other, label: "Mine Too" }).eq("id", mine!.id).select("created_by, label").single();
  expect(after).toEqual({ created_by: staffId, label: "Mine Too" });
});
