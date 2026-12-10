import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, type Frank } from "./fixtures";

// Settings → AI Governance → Credit Usage (decided directly, 2 Nov 2026):
// this month's AI requests against the allowance, by day, feature and
// person, for Owners and Admins. Usage rows aren't caller-dependent (the
// user and feature are given), so they're seeded through the service role.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function seed(frank: Frank) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const at = new Date().toISOString();
  const row = (task: string | null) => ({ agency_id: frank.agencyId, user_id: staffId, model: "claude-opus-5-5", task, created_at: at });
  const { error } = await admin
    .from("ai_usage_events")
    .insert([row("proofread"), row("proofread"), row("proofread"), row("copy_chat"), row("copy_chat"), row(null)]);
  if (error) throw error;
  const cap = (await admin.from("agencies").select("ai_monthly_request_cap").eq("id", frank.agencyId).single()).data!
    .ai_monthly_request_cap as number;
  return { cap };
}

const stat = (page: import("@playwright/test").Page, label: string) =>
  page.locator(".stat").filter({ has: page.locator(".l").getByText(label) }).locator(".n");

test("an Admin sees this month's requests against the allowance, by feature and person", async ({ page, frank }) => {
  const { cap } = await seed(frank);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/ai/credit-usage`);
  await expect(stat(page, "Used this month")).toHaveText("6");
  await expect(stat(page, "Left, of")).toHaveText((cap - 6).toLocaleString("en"));
  await expect(page.getByRole("meter", { name: "Allowance used" })).toHaveAttribute("aria-valuenow", "6");
  const feature = page.locator(".an-sec").filter({ has: page.getByRole("heading", { name: "By feature" }) });
  await expect(feature.locator(".an-bar").first()).toContainText("Proofreading");
  await expect(feature.locator(".an-bar").first()).toContainText("3");
  await expect(feature.locator(".an-bar", { hasText: "Draft with Frank" })).toContainText("2");
  await expect(feature.locator(".an-bar", { hasText: "Earlier requests" })).toContainText("1");
  const person = page.locator(".an-sec").filter({ has: page.getByRole("heading", { name: "By person" }) });
  await expect(person.locator(".an-bar")).toHaveCount(1);
  await expect(person.locator(".an-bar")).toContainText("6");
  // A column for each day of the month, today's holding all six.
  const today = new Date().getUTCDate();
  await expect(page.locator(".cu-days .an-trend-col").nth(today - 1)).toHaveAttribute("title", `${today}: 6 requests`);
  // No longer Coming soon in the menu.
  await expect(page.locator(".setnav-item", { hasText: "Credit Usage" }).locator(".setnav-soon")).toHaveCount(0);
});

test("with nothing used yet, the page says so", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/ai/credit-usage`);
  await expect(stat(page, "Used this month")).toHaveText("0");
  await expect(page.getByText("Nothing yet this month.")).toHaveCount(2);
});

test("a User can't see it", async ({ page, frank }) => {
  await seed(frank);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/ai/credit-usage`);
  await expect(page.getByText("Only Owners and Admins can see Credit Usage.")).toBeVisible();
  await expect(page.locator(".stat")).toHaveCount(0);
});

// Settings is for a computer (a phone is sent elsewhere); at its narrowest,
// the month's 30 columns still fit.
test("at Settings' narrowest, nothing is wider than the screen", async ({ page, frank }) => {
  await seed(frank);
  await page.setViewportSize({ width: 900, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/ai/credit-usage`);
  await expect(stat(page, "Used this month")).toHaveText("6");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

// AI request top-ups (phase207, decided directly 10 Dec 2026).
async function addPack(frank: Frank, requests: number, used: number, expiresInDays: number, tag: string) {
  const { error } = await admin.from("ai_credit_packs").insert({
    agency_id: frank.agencyId,
    requests,
    used,
    paddle_transaction_id: `txn_e2e_${tag}_${frank.agencyId}`,
    bought_at: new Date(Date.now() - 86400000).toISOString(),
    expires_at: new Date(Date.now() + expiresInDays * 86400000).toISOString(),
  });
  if (error) throw error;
}
async function useUp(frank: Frank, n: number) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const rows = Array.from({ length: n }, () => ({ agency_id: frank.agencyId, user_id: staffId, model: "claude-opus-5-5", task: "proofread" }));
  const { error } = await admin.from("ai_usage_events").insert(rows);
  if (error) throw error;
}

test("from 80% of the allowance a notice offers Top Up; packs are listed with what's left", async ({ page, frank }) => {
  const cap = (await admin.from("agencies").select("ai_monthly_request_cap").eq("id", frank.agencyId).single()).data!
    .ai_monthly_request_cap as number;
  await useUp(frank, Math.ceil(cap * 0.8));
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/ai/credit-usage`);
  await expect(page.locator(".cu-low")).toContainText("80% of this month’s allowance is used.");
  await page.locator(".cu-low").getByRole("button", { name: "Top Up" }).click();
  await expect(page.getByRole("dialog", { name: "Top Up AI Requests" }).getByRole("radio")).toHaveText([
    /100 requests\s*\$29/,
    /500 requests\s*\$119/,
    /1,000 requests\s*\$219/,
  ]);
  await page.getByRole("button", { name: "Cancel" }).click();

  // With credits to fall back on, no notice; an expired pack says so.
  await addPack(frank, 500, 160, 300, "a");
  await addPack(frank, 100, 20, -1, "b");
  await page.reload();
  await expect(page.locator(".cu-topups-h")).toContainText("340 left");
  await expect(page.locator(".cu-packs .srow")).toHaveCount(2);
  await expect(page.locator(".cu-packs .srow").first()).toContainText("Expired");
  await expect(page.locator(".cu-packs .srow").nth(1)).toContainText("340 left");
  await expect(page.locator(".cu-low")).toHaveCount(0);
});

test("the AI limit's link opens Top Up", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/ai/credit-usage?topup=1`);
  await expect(page.getByRole("dialog", { name: "Top Up AI Requests" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page).toHaveURL(`${APP_URL}/settings/ai/credit-usage`);
});

test("only Owners and Admins on a paid plan can buy", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  const buy = () => page.request.post(`${APP_URL}/api/billing/ai-pack`, { data: { agencyId: frank.agencyId, requests: 100 } });
  // A size that isn't on sale.
  expect((await page.request.post(`${APP_URL}/api/billing/ai-pack`, { data: { agencyId: frank.agencyId, requests: 250 } })).status()).toBe(400);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  expect((await buy()).status()).toBe(403);
  await admin.from("memberships").update({ role: "admin" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  await admin.from("agencies").update({ plan: "free", trial_ends_at: new Date(Date.now() + 86400000 * 10).toISOString() }).eq("id", frank.agencyId);
  const free = await buy();
  expect(free.status()).toBe(403);
  expect((await free.json()).error).toContain("Top-ups are for paid plans");
  await page.goto(`${APP_URL}/settings/ai/credit-usage`);
  await expect(page.getByText("Top-ups are for paid plans.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Top Up" })).toHaveCount(0);
  await frank.loginAsClient(page);
  expect((await buy()).status()).toBe(403);
});

test("credits are spent soonest-expiring first, all or none, and only by the workspace's own people", async ({ frank }) => {
  await addPack(frank, 100, 0, 300, "late");
  await addPack(frank, 5, 0, 30, "soon");
  await addPack(frank, 50, 0, -1, "gone");
  // As the app spends them: through a signed-in member's session.
  const as = async (email: string, password: string) => {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    const { error } = await c.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return c;
  };
  const staff = await as(frank.staffEmail, frank.staffPassword);
  expect((await staff.rpc("use_ai_credits", { p_agency: frank.agencyId, p_n: 7 })).data).toBe(true);
  expect((await staff.rpc("use_ai_credits", { p_agency: frank.agencyId, p_n: 99 })).data).toBe(false);
  const { data: packs } = await admin.from("ai_credit_packs").select("requests, used").eq("agency_id", frank.agencyId).order("requests");
  expect(packs).toEqual([
    { requests: 5, used: 5 },
    { requests: 50, used: 0 },
    { requests: 100, used: 2 },
  ]);
  const { data: status } = await staff.rpc("ai_allowance_status", { p_agency: frank.agencyId });
  expect(status[0].credits).toBe(98);
  // Nobody outside the workspace can read or spend them.
  const outsider = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  expect((await outsider.rpc("use_ai_credits", { p_agency: frank.agencyId, p_n: 1 })).error).not.toBeNull();
  expect((await outsider.from("ai_credit_packs").select("id").eq("agency_id", frank.agencyId)).data ?? []).toEqual([]);
});
