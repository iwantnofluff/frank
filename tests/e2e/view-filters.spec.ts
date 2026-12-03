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
