import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";

// advance_creative_stage() (supabase/migrations/phase9_advance_creative_stage.sql,
// extended by phase13_simplify_stage_pipeline.sql) is the only stage
// transition built: Internal Review, Client Review and Approved, any
// direction from any stage. Staff-only, verified against real
// authenticated sessions at the DB layer before any UI existed — these
// specs exercise the UI built on top of that.

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;

// The post page's one Status dropdown, as the table's (direct instruction,
// in place of its six stage pills): picks a stage or status by its text.
async function pickStatus(page: import("@playwright/test").Page, option: RegExp) {
  await page.locator(".stagesel").getByRole("button", { name: /^Status of / }).click();
  await page.getByRole("listbox").getByRole("option", { name: option }).click();
}
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

test("staff advances a creative to Client Review, making it visible through a shared link", async ({ page, frank }) => {
  // In Production: from Concept, the dropdown first asks to approve its
  // Concept, as the table's does (stage-statuses.spec).
  const creativeId = await frank.createCreativeAtStage(2, "Advance To Review Test");
  await frank.loginAsStaff(page);
  await page.goto(`/creatives/${creativeId}`);
  await page.waitForSelector(".stage-h");

  // One dropdown, naming the stage the post is in: "2." alone until the
  // statuses load, then the status the post took on arriving, "2a.".
  const status = page.locator(".stagesel").getByRole("button", { name: /^Status of / });
  await expect(status).toHaveText(/^2[a-z]?\./);
  await pickStatus(page, /^4\./);
  await expect(status).toHaveText(/^4\./, { timeout: 15_000 });

  await page.getByRole("button", { name: "Share for review" }).click();
  await page.click('button[role="radio"]:has-text("Current Post")');
  await page.click('button:has-text("Create link")');
  await page.waitForSelector(".linkrow code");
  const shareLink = (await page.locator(".linkrow code").textContent())!.trim();

  const guestContext = await page.context().browser()!.newContext();
  const guestPage = await guestContext.newPage();
  await guestPage.goto(shareLink);
  await expect(guestPage.getByText("Advance To Review Test").first()).toBeVisible();
  await guestContext.close();
});

test("a real client-role session has no entry point and cannot advance a creative directly", async ({ page, frank }) => {
  const creativeId = await frank.createCreativeAtStage(1);
  await frank.loginAsClient(page);
  await page.goto(`/creatives/${creativeId}`);
  await page.waitForSelector(".stage-h");
  // A client sees the stage, read only: its pill, never the team's
  // dropdown. (Looked for once the pill is drawn, so the absence isn't
  // checked before the page has drawn anything.)
  await expect(page.locator(".stagesel .stg")).toHaveText(/^1\./);
  await expect(page.locator(".stagesel").getByRole("button", { name: /^Status of / })).toHaveCount(0);

  // Not just UI absence — the RPC itself rejects a non-staff caller,
  // bypassing the page entirely.
  const clientSession = createClient(SUPABASE_URL, ANON_KEY);
  const { error: signInError } = await clientSession.auth.signInWithPassword({
    email: frank.clientEmail,
    password: frank.clientPassword,
  });
  expect(signInError).toBeNull();
  const { error: rpcError } = await clientSession.rpc("advance_creative_stage", {
    p_creative_id: creativeId,
    p_direction: "to_review",
  });
  expect(rpcError).not.toBeNull();
  expect(rpcError?.message).toContain("not permitted");
  await clientSession.auth.signOut();
});

// Share for review shows at any status now (phase150): share-eligibility.spec.

test("staff can approve a creative directly, and revoke that approval", async ({ page, frank }) => {
  const creativeId = await frank.createCreativeAtStage(4, "Staff Approve Test");
  await frank.loginAsStaff(page);
  await page.goto(`/creatives/${creativeId}`);
  await page.waitForSelector(".stage-h");

  const status = page.locator(".stagesel").getByRole("button", { name: /^Status of / });
  await pickStatus(page, /^5\./);
  await expect(status).toHaveText(/^5\./, { timeout: 15_000 });

  // Real attribution recorded, same shape as a guest approval gets.
  const admin = createClient(SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: approved } = await admin
    .from("creatives")
    .select("stage, approved_at, approved_by_name")
    .eq("id", creativeId)
    .single();
  expect(approved?.stage).toBe(5);
  expect(approved?.approved_at).not.toBeNull();
  expect(approved?.approved_by_name).not.toBeNull();

  // Revoke — moving back to Client Review clears the approval record.
  await pickStatus(page, /^4\./);
  await expect(status).toHaveText(/^4\./, { timeout: 15_000 });
  const { data: revoked } = await admin
    .from("creatives")
    .select("stage, approved_at, approved_by_name")
    .eq("id", creativeId)
    .single();
  expect(revoked?.stage).toBe(4);
  expect(revoked?.approved_at).toBeNull();
  expect(revoked?.approved_by_name).toBeNull();
});

test("a real client-role session cannot call the staff approve direction either", async ({ frank }) => {
  const creativeId = await frank.createCreativeAtStage(4);
  const clientSession = createClient(SUPABASE_URL, ANON_KEY);
  const { error: signInError } = await clientSession.auth.signInWithPassword({
    email: frank.clientEmail,
    password: frank.clientPassword,
  });
  expect(signInError).toBeNull();
  const { error: rpcError } = await clientSession.rpc("advance_creative_stage", {
    p_creative_id: creativeId,
    p_direction: "to_approved",
  });
  expect(rpcError).not.toBeNull();
  expect(rpcError?.message).toContain("not permitted");
  await clientSession.auth.signOut();
});
