import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_PORT, TOUR_SEEN } from "./fixtures";

// The admin area's Overview (decided directly, 4 Oct 2026): revenue, this
// month's plan changes, and the agencies that need a look. The fixture
// agency is put into each state and the overview is read for it.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ADMIN = `http://admin.frank.localhost:${APP_PORT}`;
const PASSWORD = "E2e-Admin-Test-1234!";
const DAY = 24 * 3600_000;

async function makePlatformAdmin() {
  const email = `e2e-platform-admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.invalid`;
  const { data } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  const id = data.user!.id;
  await admin.from("users").insert({ tour_seen_at: TOUR_SEEN, team_role: "content", id, email, name: "E2E Platform Admin" });
  await admin.from("platform_admins").insert({ user_id: id });
  return {
    email,
    async cleanup() {
      await admin.from("platform_admins").delete().eq("user_id", id);
      await admin.from("users").delete().eq("id", id);
      await admin.auth.admin.deleteUser(id);
    },
  };
}

async function signIn(page: Page, email: string) {
  await page.goto(`${ADMIN}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${ADMIN}/admin`, { timeout: 20_000 });
}

const group = (page: Page, name: string) => page.getByRole("region", { name, exact: true });

test("the overview reports plan changes, a trial ending, a failed payment and a limit nearly reached", async ({
  page,
  frank,
}) => {
  test.setTimeout(90_000);
  const pa = await makePlatformAdmin();
  try {
    // Starter → Free on a trial ending in three days (a downgrade)…
    await admin
      .from("agencies")
      .update({ plan: "free", trial_ends_at: new Date(Date.now() + 3 * DAY).toISOString() })
      .eq("id", frank.agencyId);
    await signIn(page, pa.email);
    await expect(page.getByRole("heading", { name: "Overview" })).toBeVisible();
    await expect(group(page, "Trials ending").locator(".srow", { hasText: "E2E Test Agency" })).toContainText("Ends");
    await expect(group(page, "Downgrades").locator(".srow", { hasText: "E2E Test Agency" })).toContainText(
      "Starter → Free",
    );
    await page.screenshot({ path: `${process.env.SHOT_DIR ?? "test-results"}/admin-overview.png`, animations: "disabled" });

    // …then Growth by card, its payment failing, its AI allowance nearly
    // used (320 of Growth's 400).
    await admin.from("agencies").update({ plan: "growth" }).eq("id", frank.agencyId);
    await admin.from("agency_billing").insert({
      agency_id: frank.agencyId,
      paddle_subscription_id: `sub_e2e_${Date.now()}`,
      status: "past_due",
      billing_interval: "monthly",
    });
    const { data: owner } = await admin.from("memberships").select("user_id").eq("agency_id", frank.agencyId).is("client_id", null).limit(1).single();
    const { error: aiError } = await admin.from("ai_usage_events").insert(
      Array.from({ length: 320 }, () => ({
        agency_id: frank.agencyId,
        user_id: owner!.user_id,
        model: "claude-haiku-5-5",
        task: "proofread",
        input_tokens: 1000,
        cache_read_tokens: 0,
        output_tokens: 500,
      })),
    );
    expect(aiError).toBeNull();

    await page.reload();
    // Its own row: every test workspace shares the name, and others
    // running alongside change plan too (to Starter or Agency, not Growth).
    await expect(group(page, "Upgrades").locator(".srow", { hasText: "E2E Test Agency" }).filter({ hasText: "Free → Growth" }).first()).toBeVisible();
    await expect(group(page, "Failed payments").locator(".srow", { hasText: "E2E Test Agency" })).toBeVisible();
    await expect(group(page, "Revenue by plan").locator(".srow", { hasText: "Growth" })).toContainText("a month");
    await expect(group(page, "Near a limit").locator(".srow", { hasText: "E2E Test Agency" })).toContainText("AI requests 320 of 400");
    // The month's AI, priced from the tokens, by feature.
    await expect(group(page, "AI by feature").locator(".srow", { hasText: "Proofreading" })).toContainText("$");
    await expect(group(page, "Trials ending").locator(".srow", { hasText: "E2E Test Agency" })).toHaveCount(0);

    // A row opens the agency.
    await group(page, "Failed payments").getByRole("link", { name: "E2E Test Agency" }).click();
    await page.waitForURL(`${ADMIN}/admin/agencies/${frank.agencyId}`, { timeout: 20_000 });
    await page.getByRole("tab", { name: "Billing and Email" }).click();
    // Its billing, from our record (Paddle has no such test subscription, so
    // its payments are either none or Paddle's own answer, shown as such).
    const billing = page.getByRole("region", { name: "Billing" });
    await expect(billing).toContainText("Payment failed, billed monthly");
    await expect(billing.locator(".srow", { hasText: "Recent payments" })).toContainText(/None yet|Paddle didn.t answer/);
    await expect(page.getByRole("link", { name: "Open Paddle" })).toHaveAttribute("href", /paddle\.com/);
    // Its people's email: test addresses are never sent to, so nothing bounced.
    await expect(page.getByText("No bounces or failures for anyone here.")).toBeVisible({ timeout: 20_000 });
    await billing.screenshot({ path: `${process.env.SHOT_DIR ?? "test-results"}/admin-agency-billing.png`, animations: "disabled" });
    // Its back arrow returns to the agencies list, now at its own address.
    await page.getByRole("link", { name: "Back to workspaces" }).click();
    await page.waitForURL(`${ADMIN}/admin/agencies`);
    await expect(page.getByRole("heading", { name: "Workspaces" })).toBeVisible();
  } finally {
    await pa.cleanup();
  }
});
