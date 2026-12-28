import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, TOUR_SEEN } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Project Settings → People (direct instruction): Add or Invite People opens
// the same window as Client Settings → People, for a teammate not on this
// client yet (given the whole client, decided directly) or someone new by
// email; whoever's added shows on the project straight away.
test("Add or Invite People in Project Settings adds a teammate and invites someone new", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  // An Owner, who can also invite an Admin (an Admin invites Users and Clients).
  await admin.from("memberships").update({ role: "owner" }).eq("user_id", staffId).eq("agency_id", frank.agencyId);
  const email = `e2e-project-add-${Date.now()}@example.invalid`;
  const { data: u } = await admin.auth.admin.createUser({ email, password: "E2e-Project-Add-1234!", email_confirm: true });
  const userId = u.user!.id;
  try {
    await admin.from("users").insert({ id: userId, email, name: "Pia Teammate", tour_seen_at: TOUR_SEEN, team_role: "content" });
    const { data: m } = await admin
      .from("memberships")
      .insert({ agency_id: frank.agencyId, user_id: userId, role: "user", accepted_at: new Date().toISOString() })
      .select("id")
      .single();

    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const people = page.getByRole("table", { name: "People on this project" });
    await expect(people).toBeVisible({ timeout: 20_000 });
    await expect(people.getByText("Pia Teammate")).toHaveCount(0);

    // A teammate not on this client: added, and on the project at once.
    await page.getByRole("button", { name: "Add or Invite People" }).click();
    const win = page.getByRole("dialog", { name: "Add or Invite People" });
    // This client only: no other clients or projects to pick from here.
    await expect(win.getByText("Client Access")).toHaveCount(0);
    await expect(win.getByLabel("Projects")).toHaveCount(0);
    await expect(win.locator(".iv-fixed")).toHaveText("E2E Test Client, and all its projects, this one included.");
    await win.getByLabel("A User on Your Team").selectOption({ label: "Pia Teammate" });
    await expect(win.getByLabel("Projects")).toHaveCount(0);
    await win.getByRole("button", { name: "Add to Client" }).click();
    await expect.poll(async () => (await admin.from("staff_client_access").select("client_id").eq("membership_id", m!.id)).data).toEqual([
      { client_id: frank.clientId },
    ]);
    await expect
      .poll(async () => ((await admin.from("project_access").select("project_id").eq("membership_id", m!.id)).data ?? []).map((r) => r.project_id))
      .toContain(frank.projectId);
    await win.getByRole("button", { name: "Cancel" }).click();
    await expect(people.getByText("Pia Teammate")).toBeVisible({ timeout: 15_000 });

    // Someone new, by email, as a Client of this client.
    const invited = `e2e-project-invite-${Date.now()}@example.invalid`;
    await page.getByRole("button", { name: "Add or Invite People" }).click();
    await win.getByLabel("First Name").fill("Nina");
    await win.getByLabel("Last Name").fill("Client");
    await win.getByLabel("Email Address").fill(invited);
    // Only a User or a Client from here.
    await expect(win.getByLabel("Role").locator("option")).toHaveText(["User", "Client"]);
    await win.getByLabel("Role").selectOption("client");
    await expect(win.getByLabel("Their Client")).toHaveCount(0);
    await expect(win.locator(".iv-fixed")).toHaveText("E2E Test Client, and all its projects, this one included.");
    await win.getByRole("button", { name: "Send Invite" }).click();
    await expect(page.getByRole("dialog", { name: "Invite Sent" })).toBeVisible({ timeout: 20_000 });
    // A Client of this client (a membership with the client on it), waiting
    // on their invite.
    const { data: invitedUser } = await admin.from("users").select("id").eq("email", invited).single();
    const { data: invitedMember } = await admin
      .from("memberships")
      .select("id, role, client_id, accepted_at")
      .eq("user_id", invitedUser!.id)
      .eq("agency_id", frank.agencyId)
      .single();
    expect(invitedMember).toMatchObject({ client_id: frank.clientId, accepted_at: null });
    expect((await admin.from("invites").select("id").eq("membership_id", invitedMember!.id)).data).toHaveLength(1);
  } finally {
    await admin.from("project_access").delete().in("membership_id", ((await admin.from("memberships").select("id").eq("user_id", userId)).data ?? []).map((r) => r.id));
    await admin.from("staff_client_access").delete().in("membership_id", ((await admin.from("memberships").select("id").eq("user_id", userId)).data ?? []).map((r) => r.id));
    await admin.from("memberships").delete().eq("user_id", userId);
    await admin.from("users").delete().eq("id", userId);
    await admin.auth.admin.deleteUser(userId);
  }
});

// One line under People, the rest behind an i beside what it explains
// (direct instruction, 28 Dec 2026: it was a paragraph).
test("People says one line, and each i its own note, by pointing or the keyboard; headings stay on one line", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("memberships").update({ role: "owner" }).eq("user_id", staffId).eq("agency_id", frank.agencyId);
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(`${new URL(page.url()).pathname}: ${m.text().slice(0, 900)}`));
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  const people = page.getByRole("table", { name: "People on this project" });
  await expect(people).toBeVisible({ timeout: 20_000 });
  const tip = page.getByRole("tooltip");
  await expect(tip).toHaveCount(0);
  for (const [about, note] of [
    ["who's on this project", "Owners and Admins are on every project."],
    ["Project Role", "Shown after their name in the table’s Team column."],
    ["Post Default", "Ticked, they’re on every new post’s Team."],
    ["Approves", "Who can approve concepts and posts here."],
  ]) {
    await page.getByRole("button", { name: `About ${about}`, exact: true }).hover();
    await expect(tip).toHaveCount(1);
    await expect(tip).toContainText(note);
    if (process.env.SHOT_DIR && about === "Approves") await page.screenshot({ path: `${process.env.SHOT_DIR}/people-1440.png` });
  }
  await page.mouse.move(2, 2);
  await expect(tip).toHaveCount(0);
  await page.getByRole("button", { name: "About Project Role", exact: true }).focus();
  await expect(tip).toContainText("Team column");

  // Every heading whole and on one line, at the narrowest too.
  for (const width of [1440, 1024, 900]) {
    await page.setViewportSize({ width, height: 800 });
    const heads = await people.locator(".pt-head > span").evaluateAll((els) => els.map((e) => ({ t: e.textContent, over: e.scrollWidth - e.clientWidth, h: (e as HTMLElement).offsetHeight })));
    expect(heads).toHaveLength(6);
    for (const h of heads) {
      expect(h.over, `${h.t} at ${width}`).toBeLessThanOrEqual(0);
      expect(h.h, `${h.t} at ${width}`).toBeLessThan(26);
    }
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/people-${width}-w.png` });
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}/settings/people`);
  await page.getByRole("button", { name: "About who's on E2E Test Client", exact: true }).hover();
  await expect(tip).toContainText("Every Client here can pick their name on review links");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/people-client.png` });
  expect(problems.filter((p) => /nest|hydrat|descendant/i.test(p))).toEqual([]);
});

// Each used to draw itself twice when its data won the race with the page
// (ClientSettingsShell waits for the browser to start).
test("No page of Client Settings draws itself twice as it opens", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`${new URL(page.url()).pathname}: ${e.message.slice(0, 200)}`));
  await frank.loginAsStaff(page);
  for (const name of ["details", "people", "knowledge", "rules", "strategy", "statuses", "preferences", "instagram"]) {
    for (let i = 0; i < 3; i++) {
      await page.goto(`${APP_URL}/clients/${frank.clientId}/settings/${name}`);
      await expect(page.locator(".set-main h1, .set-main h2, .pad h1, .pad h2").first()).toBeVisible();
      await page.waitForLoadState("networkidle");
    }
  }
  expect(problems.filter((p) => /hydrat/i.test(p))).toEqual([]);
});
