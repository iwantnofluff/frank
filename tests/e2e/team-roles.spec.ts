import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Role types (phase205, decided directly 8 Dec 2026): a team member's kind
// of work from a fixed list, asked once if they have none, changed on My
// Profile, and shown as their role on every project unless one's set for
// them there.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return c;
};

test("someone on the team without a role type is asked once; a client's people aren't", async ({ page, browser, frank }) => {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("users").update({ team_role: null }).eq("id", staffId);
  await frank.loginAsStaff(page);
  const ask = page.getByRole("dialog", { name: "Pick your role type" });
  await expect(ask).toBeVisible({ timeout: 20_000 });
  await expect(ask.getByRole("button", { name: "Save" })).toBeDisabled();
  // Nothing closes it but answering.
  await page.keyboard.press("Escape");
  await expect(ask).toBeVisible();
  await ask.getByLabel("Role type").selectOption({ label: "Design" });
  await ask.getByRole("button", { name: "Save" }).click();
  await expect(ask).toHaveCount(0);
  expect((await admin.from("users").select("team_role").eq("id", staffId).single()).data!.team_role).toBe("design");
  await page.reload();
  await expect(page.locator(".h1")).toBeVisible({ timeout: 20_000 });
  await expect(ask).toHaveCount(0);

  const ctx = await browser.newContext();
  try {
    const c = await ctx.newPage();
    await frank.loginAsClient(c);
    await expect(c.locator(".h1")).toBeVisible({ timeout: 20_000 });
    await expect(c.getByRole("dialog", { name: "Pick your role type" })).toHaveCount(0);
  } finally {
    await ctx.close();
  }
});

test("a project shows each person's role type until a role's set for them there", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("creatives").update({ lead_user_id: staffId, team_user_ids: [staffId] }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 2600, height: 800 });
  const team = () => page.locator("tr[data-row]", { hasText: "E2E Test Creative" }).locator(".teamcell .lead");
  const open = async () => {
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.waitForSelector(".tblwrap, .empty");
    for (let i = 0; i < 6 && !(await team().count()); i++) {
      await page.getByRole("button", { name: /next/i }).first().click();
      await page.waitForTimeout(300);
    }
  };
  // The fixture's staff is Content.
  await open();
  await expect(team()).toHaveText(["E2E Staff(Content)"]);
  // Set on the project: that, there only.
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const { error } = await staff.from("project_roles").insert({ project_id: frank.projectId, user_id: staffId, role: "Lead Designer" });
  expect(error).toBeNull();
  await open();
  await expect(team()).toHaveText(["E2E Staff(Lead Designer)"]);
  // Cleared: the role type again.
  await staff.from("project_roles").delete().eq("project_id", frank.projectId).eq("user_id", staffId);
  await open();
  await expect(team()).toHaveText(["E2E Staff(Content)"]);

  // Changed on My Profile: every project follows.
  await page.goto(`${APP_URL}/profile`);
  // (The fixture's account has no names or designation: a profile needs them.)
  await page.getByLabel("First name").fill("Erin");
  await page.getByLabel("Last name").fill("Staff");
  await page.getByLabel("Designation").fill("Strategist");
  await page.getByLabel("Role type").selectOption({ label: "Strategy" });
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await open();
  await expect(team()).toHaveText(["Erin Staff(Strategy)"]);
});

test("only you set your own role type, and only from the list", async ({ frank }) => {
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const clientId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
  expect((await staff.from("users").update({ team_role: "design" }).eq("id", clientId).select("id")).data ?? []).toHaveLength(0);
  expect((await admin.from("users").select("team_role").eq("id", clientId).single()).data!.team_role).toBeNull();
  expect((await staff.from("users").update({ team_role: "wizard" }).eq("id", staffId)).error).not.toBeNull();
  expect((await staff.from("users").update({ team_role: "marketing" }).eq("id", staffId).select("team_role")).data).toEqual([{ team_role: "marketing" }]);
});

// In the post's window, Team shows each person's role after their name, on
// their chip and in + Add someone (direct instruction, 8 Dec 2026).
test("the post's Team shows each person's role after their name", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("creatives").update({ lead_user_id: staffId, team_user_ids: [staffId] }).eq("id", frank.creativeId);
  // A second Admin, on every project, with a role type of their own.
  const email = `e2e-role-${Date.now()}@example.invalid`;
  const { data: u } = await admin.auth.admin.createUser({ email, password: "Passw0rd!x9", email_confirm: true });
  await admin.from("users").insert({ id: u.user!.id, email, name: "Dana Design", team_role: "design" });
  await admin.from("memberships").insert({ agency_id: frank.agencyId, user_id: u.user!.id, role: "admin", accepted_at: new Date().toISOString() });
  try {
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 2600, height: 800 });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.waitForSelector(".tblwrap, .empty");
    const team = page.locator("tr[data-row]", { hasText: "E2E Test Creative" }).locator("td", { has: page.locator(".teamcell") });
    for (let i = 0; i < 6 && !(await team.count()); i++) {
      await page.getByRole("button", { name: /next/i }).first().click();
      await page.waitForTimeout(300);
    }
    await team.getByRole("button", { name: "Update Team", exact: true }).click();
    await expect(page.locator(".teampick .tchip")).toHaveText(["E2E Staff(Content)"]);
    await page.locator("#nbTeam").click();
    await expect(page.getByRole("group", { name: "Design" }).getByRole("option")).toHaveText(["Dana Design"]);
  } finally {
    await admin.from("memberships").delete().eq("user_id", u.user!.id);
    await admin.from("users").delete().eq("id", u.user!.id);
    await admin.auth.admin.deleteUser(u.user!.id);
  }
});
