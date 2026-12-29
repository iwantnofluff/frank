import { test, expect } from "./fixtures";

test("settings — Knowledge → Format Directions", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto("/settings/knowledge/format-directions");
  // The menu renders at once; wait for the page's own content.
  await page.waitForSelector(".fd-cat");
  await expect(page).toHaveScreenshot("settings-knowledge.png");
});

test("settings — team roster", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto("/settings/team");
  // useTeamMembers' `user:users(...)` embed used to be ambiguous
  // (memberships has two FKs to users: user_id and invited_by), which
  // PostgREST rejected for every caller — the page silently landed on its
  // "Couldn't load the team" error state. Assert the real row renders,
  // not just that the page doesn't crash, or a regression back to the
  // ambiguous embed would pass unnoticed again.
  await page.waitForSelector(".clients, .empty");
  await expect(page.locator(".empty")).toHaveCount(0);
  const row = page.locator(".crow:not(.head)").first();
  await expect(row).toContainText("E2E Staff");
  await expect(row).toContainText(frank.staffEmail);
  // The fixture's email differs by slot and run name (frank.staffEmail
  // is its slot's reused account) — its rendered width varies run to run,
  // which would make a plain screenshot flaky on nothing but string
  // length. Mask that column; the content assertions above already cover
  // it precisely.
  await expect(page).toHaveScreenshot("settings-team.png", {
    // The email cell is each row's second column; matched as a direct
    // child, since the name cell now has its own nested divs (photo, name).
    // Every row's: the client's reused account is named by its slot too.
    // Date Added (the fourth) too: it's today, so it changes every day.
    mask: [page.locator(".crow:not(.head) > div:nth-child(2)"), page.locator(".crow:not(.head) > div:nth-child(4)")],
  });
});

// Format Directions now lists the whole format catalog up front, grouped
// by category (lib/formats.ts) — there's no more opt-in "+ Add format"
// picker (docs/parity-gaps.md). Only the first category starts open.
test("settings — edit a format direction inline", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto("/settings/knowledge");
  await page.waitForSelector(".fd-cat");

  const row = page.locator(".fd-row", { hasText: "Instagram Post" });
  await expect(row).toBeVisible();
  await expect(row.locator(".fd-m")).toContainText("no caption");

  await row.locator("button.fbtn", { hasText: "Edit" }).click();
  await row.locator("textarea.bin").fill("Keep the hook in the first line.");
  await row.locator('input[type="number"]').first().fill("125");
  await row.locator("button.btn.primary.sm", { hasText: "Save" }).click();

  await expect(row.locator(".fd-d")).toHaveText("Keep the hook in the first line.");
  await expect(row.locator(".fd-m")).toContainText("125 chars");
});

// Settings/layout.tsx guards every /settings/* route directly, not just
// NavRail's link — a client typing the URL should never render staff
// configuration (docs/parity-gaps.md, client-view audit).
test("settings — a real client-role session is redirected away", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto("/settings/brand");
  await page.waitForURL(/\/dashboard$/, { timeout: 15000 });
  await expect(page.locator(".setnav")).toHaveCount(0);
});

test("settings — the left menu: sections open one at a time, pages have their own addresses", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto("/settings");
  await page.waitForURL(/\/settings\/general\/workspace$/);
  const nav = page.getByRole("navigation", { name: "Settings sections" });
  await expect(nav.getByRole("button", { name: "General" })).toHaveAttribute("aria-expanded", "true");
  await expect(nav.getByRole("link", { name: "Workspace Profile" })).toHaveAttribute("aria-current", "true");

  // The section you're in stays open while you look through the others, one
  // at a time (29 Dec 2026), and going to a page in one closes it.
  await nav.getByRole("button", { name: "Team" }).click();
  await expect(nav.getByRole("link", { name: "Users" })).toBeVisible();
  await nav.getByRole("button", { name: "Billing" }).click();
  await expect(nav.getByRole("link", { name: "Users" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "Workspace Profile" })).toHaveAttribute("aria-current", "true");
  await nav.getByRole("link", { name: "Overview" }).click();
  await page.waitForURL(/\/settings\/billing\/overview$/);
  await expect(nav.getByRole("link", { name: "Workspace Profile" })).toHaveCount(0);
  // Plans is Billing's, straight after Overview (2 Nov 2026); nothing is
  // marked Soon any more.
  await expect(nav.locator(".setnav-item")).toHaveText(["Overview", "Plans", "Invoice Settings", "Invoices", "Payment Methods"]);
  await expect(nav.locator(".setnav-soon")).toHaveCount(0);
  await nav.getByRole("link", { name: "Plans" }).click();
  await page.waitForURL(/\/settings\/billing\/plans$/);
  await expect(nav.getByRole("button", { name: "Your Plan" })).toHaveCount(0);
  await page.goto("/settings/plan/plans");
  await page.waitForURL(/\/settings\/billing\/plans$/);
  await expect(nav.getByRole("link", { name: "Plans" })).toHaveAttribute("aria-current", "true");

  // Colour Presets and Interface Colours are one page now.
  await page.goto("/settings/customisation/colour-presets");
  await page.waitForURL(/\/settings\/general\/customisation$/);
  await expect(page.getByRole("heading", { name: "Customisation" })).toBeVisible();
  await expect(page.locator(".panel-h", { hasText: "Colour Presets" })).toBeVisible();
  await expect(page.locator(".panel-h", { hasText: "Interface Colours" })).toBeVisible();

  // Old addresses still land somewhere sensible.
  await page.goto("/settings/team");
  await page.waitForURL(/\/settings\/team\/users$/);
  await expect(nav.getByRole("button", { name: "Team" })).toHaveAttribute("aria-expanded", "true");

  // The whole menu collapses, like the review page's.
  await nav.getByRole("button", { name: "Hide settings menu" }).click();
  await expect(nav.getByRole("button", { name: "General" })).toHaveCount(0);
  await nav.getByRole("button", { name: "Show settings menu" }).click();
  await expect(nav.getByRole("button", { name: "General" })).toBeVisible();
});

test("settings — Account URL shows the agency's own address", async ({ page, frank }) => {
  const { createClient } = await import("@supabase/supabase-js");
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
  const sub = `e2eu${Date.now().toString(36)}`;
  await admin.from("agencies").update({ subdomain: sub }).eq("id", frank.agencyId);
  await frank.loginAsStaff(page);
  await page.goto("/settings/general/account-url");
  // The name and the address are one page; the old addresses lead to it.
  await page.waitForURL(/\/settings\/general\/workspace$/);
  await expect(page.locator(".srow", { hasText: "Workspace URL" })).toContainText(`${sub}.beingfrank.app`);
  await expect(page.getByRole("button", { name: "Copy" })).toBeVisible();
  // The name saves on its own.
  await page.getByLabel("Workspace Name", { exact: true }).fill("E2E Renamed Agency");
  await page.getByRole("button", { name: "Save workspace name" }).click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  expect((await admin.from("agencies").select("name").eq("id", frank.agencyId).single()).data!.name).toBe("E2E Renamed Agency");
  await admin.from("agencies").update({ name: "E2E Test Agency" }).eq("id", frank.agencyId);
});
