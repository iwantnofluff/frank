import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL, PHONE_VIEWPORT } from "./fixtures";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);

function cssVar(page: Page, name: string) {
  return page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
}

async function waitForVar(page: Page, name: string, value: string) {
  await expect.poll(() => cssVar(page, name), { timeout: 10_000 }).toBe(value);
}

// Logo and colours are a Growth-and-up feature (phase41); these specs are
// about how branding behaves, so the fixture agency is on Growth.
// plan-enforcement.spec.ts covers what lower plans see.
test.beforeEach(async ({ frank }) => {
  await admin.from("agencies").update({ plan: "growth" }).eq("id", frank.agencyId);
});

test("a preset previews live, reverts if not saved, and applies everywhere once saved", async ({
  page,
  browser,
  frank,
}) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  const harbour = page.getByRole("button", { name: "Harbour" });
  await expect(page.getByRole("button", { name: "No Fluff" })).toHaveAttribute("aria-pressed", "true");

  await harbour.click();
  await expect(harbour).toHaveAttribute("aria-pressed", "true");
  await waitForVar(page, "--action", "#1B7F89");
  await expect(page.locator(".unsaved")).toHaveText("Unsaved changes");

  // Leaving without saving puts the saved theme back.
  await page.getByRole("link", { name: "Clients" }).click();
  await page.waitForURL(`${APP_URL}/dashboard`);
  await waitForVar(page, "--action", "#007BFF");

  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  await harbour.click();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  const { data: row } = await admin.from("agency_settings").select("theme").eq("agency_id", frank.agencyId).single();
  expect(row!.theme).toMatchObject({ action: "#1B7F89", rail: "#144B5C", hl: "#FFFBF0", private: "#FF5590" });

  await page.goto(`${APP_URL}/dashboard`);
  await waitForVar(page, "--action", "#1B7F89");
  await waitForVar(page, "--rail", "#144B5C");

  const clientContext = await browser.newContext();
  const clientPage = await clientContext.newPage();
  await frank.loginAsClient(clientPage);
  await waitForVar(clientPage, "--action", "#1B7F89");
  await clientContext.close();

  const token = await frank.createSharedLink();
  const guestContext = await browser.newContext({ viewport: PHONE_VIEWPORT });
  const guest = await guestContext.newPage();
  await guest.goto(`${APP_URL}/review/${token}`);
  await waitForVar(guest, "--action", "#1B7F89");
  await guestContext.close();
});

test("hex edits, saved presets and Reset to Default", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await frank.loginAsStaff(page);
  // Colours are edited on Brand Colours…
  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  const hex = page.getByLabel("Primary Action hex");
  await hex.fill("not a colour");
  await hex.blur();
  await expect(hex).toHaveValue("#007BFF");
  await hex.fill("#123456");
  await hex.blur();
  await waitForVar(page, "--action", "#123456");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  // …and kept as a preset on the same page.
  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  await expect(page.getByRole("button", { name: "No Fluff" })).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "Save current as preset" }).click();
  const dialog = page.getByRole("dialog", { name: "Save Colour Preset" });
  await dialog.getByLabel("Preset Name").fill("Harbour");
  await dialog.getByRole("button", { name: "Save Preset" }).click();
  await expect(dialog.locator(".autherr")).toHaveText('"Harbour" is a built-in preset — pick another name');
  await dialog.getByLabel("Preset Name").fill("Kabir & Sons");
  await dialog.getByRole("button", { name: "Save Preset" }).click();
  await expect(dialog).toHaveCount(0);
  const mine = page.locator(".pre.custom", { hasText: "Kabir & Sons" });
  await expect(mine).toHaveAttribute("aria-pressed", "true");

  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  const { data: saved } = await admin
    .from("agency_settings")
    .select("theme, custom_presets")
    .eq("agency_id", frank.agencyId)
    .single();
  expect(saved!.theme.action).toBe("#123456");
  expect(Object.keys(saved!.custom_presets)).toEqual(["Kabir & Sons"]);

  await page.getByRole("button", { name: "Reset to Default" }).click();
  await expect(page.getByRole("button", { name: "No Fluff" })).toHaveAttribute("aria-pressed", "true");
  await waitForVar(page, "--action", "#007BFF");
  await page.getByRole("button", { name: "Delete preset Kabir & Sons", exact: true }).click();
  await expect(mine).toHaveCount(0);
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  const { data: after } = await admin
    .from("agency_settings")
    .select("theme, custom_presets")
    .eq("agency_id", frank.agencyId)
    .single();
  expect(after!.theme.action).toBe("#007BFF");
  expect(after!.custom_presets).toEqual({});
});

test("the agency logo shows on the rail, for clients, and on review links", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  let storageKey: string | null = null;
  try {
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/customisation/logo`);
    const b64 = await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 600;
      c.height = 300;
      const g = c.getContext("2d")!;
      g.fillStyle = "#0f766e";
      g.fillRect(0, 0, 600, 300);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.getByLabel("Workspace logo file").setInputFiles({
      name: "agency.png",
      mimeType: "image/png",
      buffer: Buffer.from(b64, "base64"),
    });
    const cropper = page.getByRole("dialog", { name: "Position the workspace logo" });
    await cropper.getByRole("button", { name: "Use image" }).click();
    await expect(page.getByRole("button", { name: "Remove" })).toBeVisible({ timeout: 20_000 });

    const { data: s } = await admin
      .from("agency_settings")
      .select("logo_asset_id")
      .eq("agency_id", frank.agencyId)
      .single();
    const { data: a } = await admin.from("assets").select("storage_key").eq("id", s!.logo_asset_id).single();
    storageKey = a!.storage_key;
    expect(storageKey).toMatch(new RegExp(`^${frank.agencyId}/agency-logo/`));

    // The agency's logo, after Frank's in the header.
    const railLogo = page.locator("img.hbrand-agency");
    await expect(railLogo).toBeVisible();

    const clientContext = await browser.newContext();
    const clientPage = await clientContext.newPage();
    await frank.loginAsClient(clientPage);
    const clientRailLogo = clientPage.locator("img.hbrand-agency");
    await expect(clientRailLogo).toBeVisible();
    await expect.poll(() => clientRailLogo.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(512);
    await clientContext.close();

    const token = await frank.createSharedLink();
    const guestContext = await browser.newContext({ viewport: PHONE_VIEWPORT });
    const guest = await guestContext.newPage();
    await guest.goto(`${APP_URL}/review/${token}`);
    await expect(guest.locator(".rv-agency img").first()).toBeVisible();
    await guestContext.close();

    await page.getByRole("button", { name: "Remove" }).click();
    await expect(railLogo).toHaveCount(0);
    // Back to the agency's initial.
    await expect(page.locator(".hbrand-initial")).toHaveText("E");
  } finally {
    if (storageKey) await admin.storage.from("assets").remove([storageKey]);
  }
});

test("a User can see the agency's look but not change it", async ({ page, frank }) => {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  await expect(page.getByText("Only Admins, Owners and the Primary Owner can change this.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Save Changes" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Harbour" })).toBeDisabled();
});

// Table Row Colours (direct instruction, 28 Dec 2026).
test("the green and red of table rows are defaults here, and can be changed", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const created_by = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { error } = await admin
    .from("creatives")
    .insert({ project_id: frank.projectId, name: "Row colour", format: "ig_feed", stage: 5, position: 11, created_by, scheduled_at: new Date().toISOString() });
  if (error) throw error;
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  const done = page.getByLabel("Approved and Live Rows hex");
  await expect(done).toHaveValue("#FBFEFC");
  await expect(page.getByLabel("Cancelled Rows hex")).toHaveValue("#FFFBFB");
  if (process.env.SHOT_DIR) {
    await done.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.SHOT_DIR}/rows-1440.png` });
    await page.setViewportSize({ width: 1024, height: 768 });
    await done.scrollIntoViewIfNeeded();
    await page.screenshot({ path: `${process.env.SHOT_DIR}/rows-1024.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await done.fill("#E0F0FF");
  await done.blur();
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");

  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const cell = page.locator(".tbl tbody tr[data-row]", { hasText: "Row colour" }).locator("> td.skchk");
  await expect(cell).toBeVisible({ timeout: 20_000 });
  await page.mouse.move(0, 0);
  await expect(cell).toHaveCSS("background-color", "rgb(224, 240, 255)");
  await cell.hover();
  await expect(cell).toHaveCSS("background-color", "rgb(197, 226, 255)");

  await page.goto(`${APP_URL}/settings/customisation/brand-colours`);
  await expect(done).toHaveValue("#E0F0FF");
  await page.getByRole("button", { name: "Reset to Default" }).click();
  await expect(done).toHaveValue("#FBFEFC");
  await page.getByRole("button", { name: "Save Changes" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await waitForVar(page, "--done-row", "#FBFEFC");
});
