import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The concept generator's foundations (Phase 1b of its brief): each
// workspace's own levers (phase177, decided directly: the agency's to
// control) and its House Style (phase175).

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
test("an Admin adds, edits and switches off the workspace's own levers; a User reads them, a client none", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/knowledge/levers`);
  // Each workspace starts with Cialdini's six (phase177).
  const cialdini = page.locator(".lever-panel", { hasText: "Cialdini's Principles" });
  await expect(cialdini.locator(".lever-row b")).toHaveText(["Reciprocity", "Commitment and Consistency", "Social Proof", "Authority", "Liking", "Scarcity"], { timeout: 20_000 });

  await page.getByRole("button", { name: "Add Lever" }).click();
  await page.getByLabel("Framework").selectOption("biases");
  await page.getByLabel("Name").fill("Loss Aversion");
  await page.getByLabel("What It Is").fill("Losing hurts more than gaining pleases.");
  await page.locator("form").getByRole("button", { name: "Add Lever" }).click();
  const row = page.locator(".lever-panel", { hasText: "Behavioural Biases" }).locator(".lever-row", { hasText: "Loss Aversion" });
  await expect(row).toContainText("Losing hurts more than gaining pleases.");
  await row.getByRole("button", { name: "Edit" }).click();
  await page.getByLabel("What It Is").fill("Losing hurts more than an equal gain pleases.");
  await page.getByRole("button", { name: "Save Lever" }).click();
  await expect(row).toContainText("an equal gain");
  await row.getByRole("button", { name: "Loss Aversion on" }).click();
  await expect(row).toHaveClass(/off/);
  const stored = async () => (await admin.from("framework_levers").select("agency_id, active").eq("agency_id", frank.agencyId).eq("name", "Loss Aversion").maybeSingle()).data;
  await expect.poll(stored).toEqual({ agency_id: frank.agencyId, active: false });

  // A User reads them and changes nothing, even directly.
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "user" }).eq("user_id", staffId).eq("agency_id", frank.agencyId);
  await admin.from("staff_client_access").insert({ membership_id: (await admin.from("memberships").select("id").eq("user_id", staffId).eq("agency_id", frank.agencyId).single()).data!.id, client_id: frank.clientId });
  await page.reload();
  await expect(cialdini.locator(".lever-row b").first()).toHaveText("Reciprocity", { timeout: 20_000 });
  await expect(page.getByRole("button", { name: "Add Lever" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Edit" })).toHaveCount(0);
  const s = anon();
  await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  expect(((await s.from("framework_levers").select("name").eq("agency_id", frank.agencyId)).data ?? []).length).toBe(7);
  const { data: changed } = await s.from("framework_levers").update({ name: "Hijacked" }).eq("agency_id", frank.agencyId).select("id");
  expect(changed ?? []).toEqual([]);

  // A client reads none.
  const c = anon();
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("framework_levers").select("id")).data).toEqual([]);
});

test("an Admin edits the House Style or goes back to Frank's default", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/knowledge/house-style`);
  const box = page.getByRole("textbox", { name: "House style" });
  await expect(box).toHaveValue(/^Plain, direct, human-sounding copy\./, { timeout: 20_000 });
  await expect(page.locator(".housestyle .sync").first()).toHaveText("Frank's default");

  await box.fill("Short sentences. British spelling.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".housestyle .sync").first()).toHaveText("Your own");
  const stored = async () => (await admin.from("agency_settings").select("house_style").eq("agency_id", frank.agencyId).maybeSingle()).data?.house_style ?? null;
  await expect.poll(stored).toBe("Short sentences. British spelling.");

  await page.getByRole("button", { name: /Use Frank.s Default/ }).click();
  await expect.poll(stored).toBeNull();
  await expect(box).toHaveValue(/^Plain, direct, human-sounding copy\./);
});
