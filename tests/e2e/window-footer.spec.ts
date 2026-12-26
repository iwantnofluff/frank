import type { Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// The Edit window's footer is the same on every tab (decided directly, 26
// Dec 2026): Cancel, Save, Save and Close. Both saves take the simple
// fields of every tab; what's kept as versions has its own button.
const foot = (page: Page, name: string) => page.locator(".modal-f").getByRole("button", { name, exact: true });
const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true }).click();
async function openEdit(page: Page, id: string) {
  await page.goto(`${APP_URL}/creatives/${id}`);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await expect(page.locator(".modal")).toBeVisible();
}
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);

test("Save and Save and Close take every tab's fields, from any tab", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const post = async () =>
    (await admin.from("creatives").select("name, scheduled_at, concept").eq("id", frank.creativeId).single()).data!;
  const asset = async () =>
    (await admin.from("creative_asset_links").select("url").eq("creative_id", frank.creativeId).maybeSingle()).data?.url;
  await frank.loginAsStaff(page);
  await openEdit(page, frank.creativeId);
  for (const t of ["Brief", "Production", "Content", "Checks"]) {
    await tab(page, t);
    for (const b of ["Cancel", "Save", "Save and Close"]) await expect(foot(page, b)).toBeEnabled();
  }

  // Changed on Content and the Brief, saved from Checks; it stays open.
  await tab(page, "Content");
  await page.fill("#assetLink", "https://example.com/final");
  await tab(page, "Brief");
  await page.fill("#nbName", "Saved from Checks");
  await tab(page, "Checks");
  await foot(page, "Save").click();
  await expect(foot(page, "Saved")).toBeVisible({ timeout: 15_000 });
  expect((await post()).name).toBe("Saved from Checks");
  expect(await asset()).toBe("https://example.com/final");

  // The Brief's date, from Content's Save and Close: it used to be lost.
  await tab(page, "Brief");
  await page.fill("#nbDate", "2027-05-05");
  await tab(page, "Content");
  await foot(page, "Save and Close").click();
  await expect(page.locator(".modal")).toHaveCount(0, { timeout: 15_000 });
  expect((await post()).scheduled_at).toContain("2027-05-0");

  // A name taken away is asked for, on the Brief.
  await openEdit(page, frank.creativeId);
  await tab(page, "Brief");
  await page.fill("#nbName", "");
  await tab(page, "Content");
  await foot(page, "Save and Close").click();
  await expect(page.getByText("Give the brief a name.")).toBeVisible();
  // A link that isn't one, on Content.
  await page.fill("#nbName", "Named Again");
  await tab(page, "Content");
  await page.fill("#assetLink", "example");
  await tab(page, "Brief");
  await foot(page, "Save and Close").click();
  await expect(page.getByText("Paste the whole link, starting with https://")).toBeVisible();
});

test("Cancel names what would be lost, and nothing when there's nothing", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await openEdit(page, frank.creativeId);
  for (const t of ["Brief", "Production", "Content", "Checks"]) await tab(page, t);
  await foot(page, "Cancel").click();
  await expect(page.locator(".modal")).toHaveCount(0);

  await openEdit(page, frank.creativeId);
  await tab(page, "Brief");
  await page.fill("#nbDate", "2027-05-05");
  await tab(page, "Content");
  await page.fill("#assetLink", "https://example.com/final");
  await foot(page, "Cancel").click();
  await expect(page.getByText("the Planned Date and the Final Asset aren't saved yet. If you close now, the changes will be lost.")).toBeVisible();
  await page.getByRole("button", { name: "Keep Editing" }).click();
  await foot(page, "Save").click();
  await expect(foot(page, "Saved")).toBeVisible({ timeout: 15_000 });
  await foot(page, "Cancel").click();
  await expect(page.locator(".modal")).toHaveCount(0);
});

test("what's kept as versions is named and shown, and artwork survives a change of tab", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await openEdit(page, frank.creativeId);
  await tab(page, "Content");
  await page.locator('.modal input[type="file"]').first().setInputFiles({ name: "art.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByRole("button", { name: "Save Creative V1" })).toBeEnabled();
  await tab(page, "Brief");
  await page.fill("#nbName", "Renamed With Artwork Waiting");
  await foot(page, "Save and Close").click();
  // The name saved; the artwork still there, with its button.
  await expect(page.getByText("The artwork isn’t saved yet. It has its own Save button.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("tab", { name: "Content", exact: true })).toHaveAttribute("aria-selected", "true");
  expect((await admin.from("creatives").select("name").eq("id", frank.creativeId).single()).data!.name).toBe("Renamed With Artwork Waiting");
  await page.getByRole("button", { name: "Save Creative V1" }).click();
  await expect(page.locator(".modal-fnote")).toHaveCount(0, { timeout: 30_000 });
  await foot(page, "Save and Close").click();
  await expect(page.locator(".modal")).toHaveCount(0);
});

test("the footer's buttons keep to one line at the narrowest the window opens at", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await openEdit(page, frank.creativeId);
  for (const width of [1440, 900]) {
    await page.setViewportSize({ width, height: 800 });
    for (const t of ["Brief", "Production", "Content", "Checks"]) {
      await tab(page, t);
      const odd = await page.locator(".modal-f").evaluate((f) => {
        const edge = f.getBoundingClientRect();
        const btns = [...f.querySelectorAll("button")].map((b) => b.getBoundingClientRect());
        const last = btns.slice(-3);
        return {
          tall: btns.filter((b) => b.height > 40).length,
          out: btns.filter((b) => b.left < edge.left || b.right > edge.right).length,
          rows: new Set(last.map((b) => Math.round(b.top))).size,
        };
      });
      expect(odd, `${t} at ${width}`).toEqual({ tall: 0, out: 0, rows: 1 });
    }
  }
});
