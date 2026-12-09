import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL, type Frank } from "./fixtures";

// Where a project's own column shows in a post's window (phase206, decided
// directly 9 Dec 2026): set on its project type, it reaches every project of
// the type; set on the project from its table's Columns picker, it's that
// project's; its type's place again stores nothing. Saved from whichever
// tab it's on.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A type with a Product column placed in Production, the fixture's planner
// of that type, with its Product column.
async function seed(frank: Frank) {
  await admin.from("project_types").insert({
    agency_id: frank.agencyId,
    delivery: "scheduled",
    name: "Field Test",
    position: 99,
    columns: { order: [], labels: {}, removed: [], added: { "new:1": { label: "Product", type: "text", options: null, section: "production" } } },
  });
  await admin.from("projects").update({ type: "Field Test" }).eq("id", frank.projectId);
  const { data } = await admin
    .from("custom_columns")
    .insert({ agency_id: frank.agencyId, project_id: frank.projectId, key: "product_t1", label: "Product", type: "text" })
    .select("id")
    .single();
  return data!.id as string;
}

async function openWindow(page: Page, frank: Frank) {
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  return page.getByRole("dialog");
}

test("a type's column shows where its type places it, and the project can move it", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const columnId = await seed(frank);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await frank.loginAsStaff(page);

  // The type's place: Production, not the Brief.
  let win = await openWindow(page, frank);
  await expect(win.locator('[data-cx="product_t1"]')).toHaveCount(0);
  await win.getByRole("tab", { name: "Production" }).click();
  await expect(win.locator('[data-cx="product_t1"]')).toBeVisible();
  // Typed there, saved with Save and Close.
  await win.locator('[data-cx="product_t1"]').locator("input, textarea").first().fill("Hand cream");
  await win.locator('[data-cx="product_t1"]').locator("input, textarea").first().press("Tab");
  await win.getByRole("button", { name: "Save and Close" }).click();
  await expect(win).toHaveCount(0);
  await expect
    .poll(async () => ((await admin.from("creatives").select("cx").eq("id", frank.creativeId).single()).data!.cx as Record<string, unknown>)?.product_t1)
    .toBe("Hand cream");

  // Moved on the project, from the table's Columns picker: Content.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: /^Columns/ }).click({ timeout: 20_000 });
  const where = page.getByLabel("Where Product shows in a post");
  await expect(where).toHaveValue("production");
  await where.selectOption("content");
  await expect.poll(async () => (await admin.from("custom_columns").select("modal_section").eq("id", columnId).single()).data!.modal_section).toBe("content");
  win = await openWindow(page, frank);
  await win.getByRole("tab", { name: "Production" }).click();
  await expect(win.locator('[data-cx="product_t1"]')).toHaveCount(0);
  await win.getByRole("tab", { name: "Content" }).click();
  await expect(win.locator('[data-cx="product_t1"]').locator("input, textarea").first()).toHaveValue("Hand cream");
  await page.keyboard.press("Escape");

  // Back to its type's place: nothing stored, so the type's later changes reach it.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: /^Columns/ }).click({ timeout: 20_000 });
  await page.getByLabel("Where Product shows in a post").selectOption("production");
  await expect.poll(async () => (await admin.from("custom_columns").select("modal_section").eq("id", columnId).single()).data!.modal_section).toBeNull();
  await page.keyboard.press("Escape");

  // Its cell's Update opens the window on its tab, at it.
  await page.setViewportSize({ width: 2600, height: 900 });
  const row = page.locator("tr[data-row]", { hasText: "E2E Test Creative" });
  for (let i = 0; i < 6 && !(await row.count()); i++) {
    await page.getByRole("button", { name: /next/i }).first().click();
    await page.waitForTimeout(300);
  }
  await row.getByRole("button", { name: "Update Product", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("tab", { name: "Production" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator('[data-cx="product_t1"]').locator("input, textarea").first()).toBeFocused();
});

test("Column Management places a type's own column, and its projects follow", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await seed(frank);
  await page.setViewportSize({ width: 1600, height: 1000 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/general/project-types`);
  await page.getByRole("button", { name: "Columns of Field Test" }).click({ timeout: 20_000 });
  const types = page.getByRole("dialog", { name: "Field Test columns" });
  await expect(types.getByLabel("Where Product shows in a post")).toHaveValue("production");
  // Frank's own columns can't be placed.
  await expect(types.getByLabel("Where Post Name shows in a post")).toHaveCount(0);
  await types.getByLabel("Where Product shows in a post").selectOption("concept");
  await types.getByRole("button", { name: "Save" }).click();
  await expect(types).toHaveCount(0);
  const { data: t } = await admin.from("project_types").select("columns").eq("agency_id", frank.agencyId).eq("name", "Field Test").single();
  expect((t!.columns as { added: Record<string, { section?: string }> }).added["new:1"].section).toBe("concept");

  // The project of the type follows: the field's under Concept on the Brief.
  const win = await openWindow(page, frank);
  await win.getByRole("tab", { name: "Brief" }).click();
  const field = win.locator('[data-cx="product_t1"]');
  await expect(field).toBeVisible();
  const conceptTop = await win.locator(".msection-h", { hasText: "Concept" }).first().evaluate((e) => e.getBoundingClientRect().top);
  const designTop = await win.locator(".msection-h", { hasText: "Design" }).first().evaluate((e) => e.getBoundingClientRect().top);
  const fieldTop = await field.evaluate((e) => e.getBoundingClientRect().top);
  expect(fieldTop).toBeGreaterThan(conceptTop);
  expect(fieldTop).toBeLessThan(designTop);
});
