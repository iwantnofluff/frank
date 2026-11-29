import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL, APP_PORT, TOUR_SEEN } from "./fixtures";

// The concept generator's foundations (phase175, Phase 1b of its brief):
// the platform's lever library, managed in Frank Admin and read by every
// workspace's team; and each workspace's House Style.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
const ADMIN = `http://admin.frank.localhost:${APP_PORT}`;
const PASSWORD = "E2e-Admin-Test-1234!";

async function platformAdmin(page: Page) {
  const email = `e2e-platform-admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.invalid`;
  const { data } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  const id = data.user!.id;
  await admin.from("users").insert({ tour_seen_at: TOUR_SEEN, id, email, name: "E2E Platform Admin" });
  await admin.from("platform_admins").insert({ user_id: id });
  await page.goto(`${ADMIN}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${ADMIN}/admin`, { timeout: 20_000 });
  return async () => {
    await admin.from("platform_admins").delete().eq("user_id", id);
    await admin.from("users").delete().eq("id", id);
    await admin.auth.admin.deleteUser(id);
  };
}

test("a platform admin adds, edits and switches off a lever; a team reads the ones on, a client none", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const name = `E2E Lever ${Date.now()}`;
  const cleanup = await platformAdmin(page);
  try {
    await page.goto(`${ADMIN}/admin/concepts/levers`);
    const cialdini = page.locator(".lever-panel", { hasText: "Cialdini's Principles" });
    await expect(cialdini.locator(".lever-row b")).toHaveText(["Reciprocity", "Commitment and Consistency", "Social Proof", "Authority", "Liking", "Scarcity"]);

    await page.getByRole("button", { name: "Add Lever" }).click();
    await page.getByLabel("Framework").selectOption("biases");
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("What It Is").fill("A test bias.");
    await page.locator("form").getByRole("button", { name: "Add Lever" }).click();
    const biases = page.locator(".lever-panel", { hasText: "Behavioural Biases" });
    const row = biases.locator(".lever-row", { hasText: name });
    await expect(row).toContainText("A test bias.");

    await row.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("What It Is").fill("A test bias, edited.");
    await page.getByRole("button", { name: "Save Lever" }).click();
    await expect(row).toContainText("A test bias, edited.");

    // The team reads it while it's on; switched off, it's gone for them.
    const s = anon();
    await s.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
    const names = async () => ((await s.from("framework_levers").select("name").eq("active", true)).data ?? []).map((l) => l.name);
    expect(await names()).toContain(name);
    await row.getByRole("button", { name: `${name} on` }).click();
    await expect(row).toHaveClass(/off/);
    await expect.poll(names).not.toContain(name);
    expect(await names()).toEqual(expect.arrayContaining(["Reciprocity", "Scarcity"]));

    // A client reads none; nobody else can use the admin routes.
    const c = anon();
    await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
    expect((await c.from("framework_levers").select("id")).data).toEqual([]);
  } finally {
    await admin.from("framework_levers").delete().eq("name", name);
    await cleanup();
  }
});

test("an Admin edits the House Style or goes back to Frank's default", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/knowledge/house-style`);
  const box = page.getByRole("textbox", { name: "House style" });
  await expect(box).toHaveValue(/^Plain, direct, human-sounding copy\./, { timeout: 20_000 });
  await expect(page.locator(".housestyle .sync").first()).toHaveText("Frank's default");
  // The admin routes aren't there on a workspace's own address at all.
  expect((await page.request.get(`${APP_URL}/api/admin/levers`)).status()).toBe(404);

  await box.fill("Short sentences. British spelling.");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".housestyle .sync").first()).toHaveText("Your own");
  const stored = async () => (await admin.from("agency_settings").select("house_style").eq("agency_id", frank.agencyId).maybeSingle()).data?.house_style ?? null;
  await expect.poll(stored).toBe("Short sentences. British spelling.");

  await page.getByRole("button", { name: /Use Frank.s Default/ }).click();
  await expect.poll(stored).toBeNull();
  await expect(box).toHaveValue(/^Plain, direct, human-sounding copy\./);
});
