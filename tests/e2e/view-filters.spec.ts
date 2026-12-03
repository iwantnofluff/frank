import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, openFilters } from "./fixtures";

// A view keeps its filters (phase189, direct instruction): changing the
// statuses, languages, platform or type shown is a change to the view, to save
// (Save as New View on the Main Table) or Cancel; a saved view brings its
// filters back when it's opened.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test.use({ viewport: { width: 1680, height: 900 } });

test("changing a filter asks to save the view or Cancel; a saved view keeps its filters", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 86_400_000).toISOString() }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty", { timeout: 20_000 });
  const save = page.locator(".split", { hasText: "Save as New View" });
  const cancel = page.locator(".calbar").getByRole("button", { name: "Cancel", exact: true });
  // Every filter is in the Filters menu (direct instruction, 3 Dec 2026).
  const platform = page.getByRole("dialog", { name: "Filters" }).getByLabel("Platform");
  await expect(save).toHaveCount(0);

  // A platform picked: a change; Cancel puts it back.
  await openFilters(page);
  await platform.selectOption("linkedin");
  await expect(save).toBeVisible();
  await cancel.click();
  await openFilters(page);
  await expect(platform).toHaveValue("all");
  await expect(save).toHaveCount(0);

  // A status, a language and Video: saved as a new view.
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("dialog", { name: "Statuses" }).getByRole("checkbox", { name: "All Statuses" }).click();
  await page.getByRole("dialog", { name: "Statuses" }).getByRole("checkbox", { name: "4. Client Review" }).click();
  await page.getByRole("dialog", { name: "Statuses" }).getByRole("button", { name: "Done" }).click();
  await expect(save).toBeVisible();
  await page.getByRole("button", { name: "Language", exact: true }).click();
  const langs = page.getByRole("dialog", { name: "Languages" });
  await langs.getByRole("checkbox", { name: "All Languages" }).click();
  await langs.getByRole("checkbox", { name: "Hindi" }).click();
  await langs.getByRole("button", { name: "Done" }).click();
  await openFilters(page);
  await page.getByRole("dialog", { name: "Filters" }).getByLabel("Type").selectOption("video");
  await save.locator(".btn.primary").first().click();
  await page.fill("#viewName", "Hindi Review");
  await page.click('.scrim button:has-text("Save")');
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "Hindi Review" })).toBeVisible();
  await expect(save).toHaveCount(0);
  const view = (await admin.from("calendar_views").select("filters").eq("project_id", frank.projectId).eq("name", "Hindi Review").single()).data!;
  expect(view.filters).toEqual({ statuses: ["4"], languages: ["Hindi"], type: "video" });

  // The Main Table shows everything; the view brings its filters back.
  await page.locator(".vtab", { hasText: "Main Table" }).click();
  await openFilters(page);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveText("All Statuses");
  await expect(page.getByLabel("Type")).toHaveValue("all");
  await expect(page.getByRole("button", { name: "Language", exact: true })).toHaveText("All Languages");
  await expect(save).toHaveCount(0);
  await page.locator(".vtab", { hasText: "Hindi Review" }).click();
  await openFilters(page);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveText("4. Client Review");
  await expect(page.getByLabel("Type")).toHaveValue("video");
  await expect(page.getByRole("button", { name: "Language", exact: true })).toHaveText("Hindi");
  await expect(page.locator(".split", { hasText: "Save" })).toHaveCount(0);
});

// Posts (All, Active, Archived), Creatives and Copy (All, Yes, No), in the
// Filters menu (direct instruction, 3 Dec 2026). With All, an archived post
// shows faded among the active, and a selection of both can Archive the
// active and Restore the archived.
test("Posts, Creatives and Copy filter the table; a mixed selection archives or restores its own", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const at = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
  await admin.from("creatives").update({ name: "Art And Copy", scheduled_at: at(1) }).eq("id", frank.creativeId);
  await frank.createArtworkVersion(frank.creativeId, 1, "a.png");
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Hello" });
  const art = await frank.createCreativeAtStage(2, "Art Only");
  await frank.createArtworkVersion(art, 1, "b.png");
  const bare = await frank.createCreativeAtStage(2, "Nothing Yet");
  const gone = await frank.createCreativeAtStage(2, "Archived Post");
  await admin.from("creatives").update({ scheduled_at: at(1) }).in("id", [art, bare, gone]);
  await admin.from("creatives").update({ archived_at: new Date().toISOString() }).eq("id", gone);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap", { timeout: 20_000 });
  const names = () => page.locator("tr[data-row] .pname").allTextContents().then((n) => n.sort());
  await expect.poll(names).toEqual(["Art And Copy", "Art Only", "Nothing Yet"]);
  const menu = await openFilters(page);
  await expect(menu.getByLabel("Posts")).toHaveValue("active");
  await menu.getByLabel("Creatives").selectOption("yes");
  await expect.poll(names).toEqual(["Art And Copy", "Art Only"]);
  await menu.getByLabel("Copy").selectOption("no");
  await expect.poll(names).toEqual(["Art Only"]);
  await menu.getByLabel("Creatives").selectOption("no");
  await expect.poll(names).toEqual(["Nothing Yet"]);
  await menu.getByLabel("Creatives").selectOption("all");
  await menu.getByLabel("Copy").selectOption("all");

  await menu.getByLabel("Posts").selectOption("all");
  await expect.poll(names).toEqual(["Archived Post", "Art And Copy", "Art Only", "Nothing Yet"]);
  await expect(page.locator("tr.is-archived")).toHaveText(/Archived Post/);
  await page.keyboard.press("Escape");
  await page.getByLabel("Select Nothing Yet").check();
  await page.getByLabel("Select Archived Post").check();
  const bar = page.locator(".selectionbar");
  await expect(bar.getByRole("button", { name: "Archive", exact: true })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  await bar.getByRole("button", { name: "Restore", exact: true }).click();
  const archivedAt = async (id: string) => (await admin.from("creatives").select("archived_at").eq("id", id).single()).data!.archived_at;
  await expect.poll(() => archivedAt(gone)).toBeNull();
  expect(await archivedAt(bare)).toBeNull();
});
