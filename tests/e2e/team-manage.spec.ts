import { createHash, randomBytes } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Browser } from "@playwright/test";
import { test, expect, APP_URL, type Frank, TOUR_SEEN } from "./fixtures";

const admin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
const PASSWORD = "E2e-Member-1234!";

async function staffUserId(frank: Frank) {
  return (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!
    .id as string;
}

async function setStaffRole(frank: Frank, role: string) {
  const { error } = await admin
    .from("memberships")
    .update({ role })
    .eq("agency_id", frank.agencyId)
    .eq("user_id", await staffUserId(frank));
  if (error) throw error;
}

// Addresses stay on .invalid so the fixture's teardown sweep picks them up.
async function seedMember(
  frank: Frank,
  opts: { role: string; name: string; pending?: boolean },
) {
  const email = `e2e-member-${Date.now()}-${randomBytes(3).toString("hex")}@example.invalid`;
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password: opts.pending ? undefined : PASSWORD,
    email_confirm: true,
  });
  if (error) throw error;
  const userId = data.user.id;
  await admin.from("users").insert({ tour_seen_at: TOUR_SEEN, team_role: "content", id: userId, email, name: opts.name });
  const { data: m, error: mErr } = await admin
    .from("memberships")
    .insert({
      agency_id: frank.agencyId,
      user_id: userId,
      role: opts.role,
      ...(opts.pending ? { accepted_at: null } : {}),
    })
    .select("id")
    .single();
  if (mErr) throw mErr;
  return { email, userId, membershipId: m.id as string };
}

async function deleteAccount(userId: string) {
  await admin.from("users").delete().eq("id", userId);
  await admin.auth.admin.deleteUser(userId);
}

async function signInAs(browser: Browser, email: string) {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${APP_URL}/login`);
  await page.fill('input[type="email"]', email);
  await page.fill('input[type="password"]', PASSWORD);
  await page.click('button[type="submit"]');
  return { context, page };
}

async function openMenu(page: import("@playwright/test").Page, name: string) {
  // The Role dropdown holds the row's options now (direct instruction).
  await page.getByRole("button", { name: new RegExp(`^${name}: .+\\. Change$`) }).click();
}

test("deactivating blocks sign-in with a clear message, and reactivating restores it", async ({
  page,
  browser,
  frank,
}) => {
  await setStaffRole(frank, "owner");
  const member = await seedMember(frank, { role: "admin", name: "Dee Activated" });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);

  await openMenu(page, "Dee Activated");
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  const row = page.locator(".crow", { hasText: member.email });
  await expect(row).toContainText("Deactivated");
  await expect(page.getByRole("status")).toHaveText("Dee Activated deactivated");
  const { data: m } = await admin
    .from("memberships")
    .select("removed_at")
    .eq("id", member.membershipId)
    .single();
  expect(m!.removed_at).not.toBeNull();

  const blocked = await signInAs(browser, member.email);
  await blocked.page.waitForURL(/\/access-removed/, { timeout: 15000 });
  await expect(blocked.page.getByRole("heading", { name: "Access removed" })).toBeVisible();
  await expect(blocked.page.locator(".fd-sub")).toContainText("Your access to E2E Test Agency on Frank");
  // Signed out, not just shown a page: the app itself sends them back to sign in.
  await blocked.page.goto(`${APP_URL}/dashboard`);
  await blocked.page.waitForURL(/\/login/, { timeout: 15000 });
  await blocked.context.close();

  await openMenu(page, "Dee Activated");
  await page.getByRole("menuitem", { name: "Reactivate" }).click();
  await expect(row).toContainText("Active");

  const back = await signInAs(browser, member.email);
  await back.page.waitForURL(/\/(home|dashboard)$/, { timeout: 15000 });
  await back.context.close();
});

test("someone already signed in is shown the message on their next page load", async ({
  page,
  browser,
  frank,
}) => {
  await setStaffRole(frank, "owner");
  const member = await seedMember(frank, { role: "user", name: "Mid Session" });
  const session = await signInAs(browser, member.email);
  await session.page.waitForURL(/\/(home|dashboard)$/, { timeout: 15000 });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);
  await openMenu(page, "Mid Session");
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await expect(page.locator(".crow", { hasText: member.email })).toContainText("Deactivated");

  await session.page.reload();
  await session.page.waitForURL(/\/access-removed/, { timeout: 15000 });
  await session.context.close();
});

test("removing a member asks first, then drops them from the team but keeps their name on past work", async ({
  page,
  frank,
}) => {
  await setStaffRole(frank, "owner");
  const member = await seedMember(frank, { role: "user", name: "Gone Soon" });
  await admin.from("staff_client_access").insert({ membership_id: member.membershipId, client_id: frank.clientId });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);

  await openMenu(page, "Gone Soon");
  await page.getByRole("menuitem", { name: "Remove from Team" }).click();
  const confirm = page.getByRole("dialog", { name: "Remove from team?" });
  // Addressed to whoever is signed in (the staff fixture, first name "E2E").
  await expect(confirm.locator(".sub")).toHaveText(/^E2E, Gone Soon will lose all access to E2E Test Agency/);
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".crow", { hasText: member.email })).toBeVisible();

  await openMenu(page, "Gone Soon");
  await page.getByRole("menuitem", { name: "Remove from Team" }).click();
  await confirm.getByRole("button", { name: "Remove from Team" }).click();
  await expect(confirm).toHaveCount(0);
  await expect(page.locator(".crow", { hasText: member.email })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Gone Soon removed from the team");

  const { data: m } = await admin
    .from("memberships")
    .select("removed_at, removed_permanently_at")
    .eq("id", member.membershipId)
    .single();
  expect(m!.removed_at).not.toBeNull();
  expect(m!.removed_permanently_at).not.toBeNull();
  const { data: grants } = await admin
    .from("staff_client_access")
    .select("id")
    .eq("membership_id", member.membershipId);
  expect(grants).toHaveLength(0);

  // Their name still resolves for a remaining member, through RLS — the same
  // lookup comments use to show who wrote what.
  const staff = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false } },
  );
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: seen } = await staff.from("users").select("name").eq("id", member.userId);
  expect(seen).toEqual([{ name: "Gone Soon" }]);
});

test("revoking a pending invite removes it and kills the link", async ({ page, frank }) => {
  await setStaffRole(frank, "owner");
  const member = await seedMember(frank, { role: "user", name: "Not Yet", pending: true });
  const token = randomBytes(32).toString("base64url");
  await admin.from("invites").insert({
    membership_id: member.membershipId,
    token_hash: createHash("sha256").update(token).digest("hex"),
    expires_at: new Date(Date.now() + 3600e3).toISOString(),
    created_by: await staffUserId(frank),
  });
  try {
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/team`);
    const row = page.locator(".crow", { hasText: member.email });
    await expect(row).toContainText("Invited");

    await openMenu(page, "Not Yet");
    await expect(page.getByRole("menuitem", { name: "Deactivate" })).toHaveCount(0);
    await page.getByRole("menuitem", { name: "Revoke Invite" }).click();
    await expect(row).toHaveCount(0);

    await page.goto(`${APP_URL}/invite/${token}`);
    await expect(page.getByRole("heading", { name: "This invite link isn't valid" })).toBeVisible();
  } finally {
    await deleteAccount(member.userId);
  }
});

test("everyone gets a menu only on the people below them (phase49)", async ({
  page,
  frank,
}) => {
  const po = await seedMember(frank, { role: "primary_owner", name: "The Primary" });
  await seedMember(frank, { role: "owner", name: "Fellow Owner" });
  await seedMember(frank, { role: "admin", name: "Some Admin" });
  await seedMember(frank, { role: "user", name: "Some User" });

  await setStaffRole(frank, "owner");
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);
  await expect(page.locator(".crow", { hasText: po.email })).toContainText("Primary Owner");
  await expect(page.getByRole("button", { name: /^The Primary: .+\. Change$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^E2E Staff: .+\. Change$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Fellow Owner: .+\. Change$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Some User: .+\. Change$/ })).toBeVisible();
  // An Owner gives Admin or User, never Owner; no Edit (direct instruction).
  await openMenu(page, "Some Admin");
  await expect(page.getByRole("menuitemradio")).toHaveText(["Admin", "User"]);
  await expect(page.getByRole("menuitem", { name: "Edit", exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // An Admin: Users only.
  await setStaffRole(frank, "admin");
  await page.reload();
  await expect(page.locator(".crow", { hasText: po.email })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Some Admin: .+\. Change$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Fellow Owner: .+\. Change$/ })).toHaveCount(0);
  await openMenu(page, "Some User");
  // The Role dropdown (direct instruction): the one role an Admin gives,
  // ticked, and (phase163) Deactivate and Remove, as an Owner has.
  await expect(page.getByRole("menuitemradio")).toHaveText(["User"]);
  await expect(page.getByRole("menuitem")).toHaveText(["Deactivate", "Remove from Team"]);
});

test("inviting someone who was deactivated points to Reactivate instead", async ({ page, frank }) => {
  await setStaffRole(frank, "owner");
  const member = await seedMember(frank, { role: "user", name: "Was Here" });
  await admin
    .from("memberships")
    .update({ removed_at: new Date().toISOString() })
    .eq("id", member.membershipId);
  await frank.loginAsStaff(page);

  const res = await page.request.post(`${APP_URL}/api/team/invite`, {
    data: { agencyId: frank.agencyId, email: member.email, role: "user", clientIds: [] },
  });
  expect(res.status()).toBe(409);
  expect((await res.json()).error).toBe(
    `${member.email} was deactivated — reactivate them from the Team list instead`,
  );
});

test("an Owner edits a User's clients and role; the Clients column and Clients page follow", async ({
  page,
  frank,
}) => {
  await setStaffRole(frank, "owner");
  const { data: second } = await admin
    .from("clients")
    .insert({ agency_id: frank.agencyId, name: "Second Client" })
    .select("id")
    .single();
  const member = await seedMember(frank, { role: "user", name: "Edit Me" });
  await admin.from("staff_client_access").insert({ membership_id: member.membershipId, client_id: frank.clientId });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);
  const row = page.locator(".crow", { hasText: member.email });
  await expect(row).toContainText("E2E Test Client");
  await expect(page.locator(".crow", { hasText: frank.staffEmail })).toContainText("All clients");

  // Each client opens its page (direct instruction).
  await expect(row.getByRole("link", { name: "E2E Test Client" })).toHaveAttribute("href", `/clients/${frank.clientId}`);
  // "+ Add Clients" under them (direct instruction): ticks, saved when it
  // closes.
  await row.getByRole("button", { name: "Add clients for Edit Me" }).click();
  const pick = page.getByRole("dialog", { name: "Edit Me's clients" });
  await expect(pick.getByRole("checkbox", { name: "E2E Test Client" })).toHaveAttribute("aria-checked", "true");
  await pick.getByRole("checkbox", { name: "E2E Test Client" }).click();
  await pick.getByRole("checkbox", { name: "Second Client" }).click();
  await pick.getByRole("button", { name: "Done" }).click();
  await expect(pick).toHaveCount(0);
  await expect(row).toContainText("Second Client");
  await expect(row).not.toContainText("E2E Test Client");
  // All Clients ticks every one.
  await row.getByRole("button", { name: "Add clients for Edit Me" }).click();
  await pick.getByRole("checkbox", { name: "All Clients" }).click();
  await expect(pick.getByRole("checkbox", { name: "E2E Test Client" })).toHaveAttribute("aria-checked", "true");
  await pick.getByRole("checkbox", { name: "All Clients" }).click();
  await pick.getByRole("checkbox", { name: "Second Client" }).click();
  await pick.getByRole("button", { name: "Done" }).click();
  await expect(row).toContainText("Second Client");

  const { data: grants } = await admin
    .from("staff_client_access")
    .select("client_id")
    .eq("membership_id", member.membershipId);
  expect(grants).toEqual([{ client_id: second!.id }]);

  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "Clients" }).click();
  // On the Clients page before reading its rows (Users lists clients' people too).
  await expect(page.getByRole("heading", { name: "Client Access" })).toBeVisible();
  await expect(page.locator(".crow", { hasText: "Second Client" })).toContainText("Edit Me");
  await expect(page.locator(".crow", { hasText: "E2E Test Client" })).toContainText("No Users");
  // Beside the team's Users, the client's own people (direct instruction).
  await expect(page.locator(".crow.head").first()).toContainText("Internal Members");
  await expect(page.locator(".crow.head").first()).toContainText("Client Members");
  await expect(page.locator(".crow.head").first()).toContainText("Total Members");
  // Each client's name opens its page (direct instruction).
  await expect(page.getByRole("link", { name: "Second Client" })).toHaveAttribute("href", `/clients/${second!.id}`);
  await expect(page.locator(".crow", { hasText: "E2E Test Client" })).toContainText("E2E Client User");
  await expect(page.locator(".vdots")).toHaveCount(0);
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "Users" }).click();

  // Made an Admin straight from the Role dropdown: every client, so their
  // grants go.
  await openMenu(page, "Edit Me");
  await page.getByRole("menuitemradio", { name: "Admin" }).click();
  await expect(row).toContainText("Admin");
  await expect(row).toContainText("All clients");
  const { data: after } = await admin
    .from("staff_client_access")
    .select("id")
    .eq("membership_id", member.membershipId);
  expect(after).toHaveLength(0);
});

// Since phase49 an Admin manages the Users below them: their clients, not
// their role (User is the only one below Admin).
test("an Admin sees who has which clients, and changes a User's", async ({ page, frank }) => {
  const member = await seedMember(frank, { role: "user", name: "Read Only" });
  await admin.from("staff_client_access").insert({ membership_id: member.membershipId, client_id: frank.clientId });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);
  await expect(page.locator(".crow", { hasText: member.email })).toContainText("E2E Test Client");
  // Every Admin invites (phase163).
  await expect(page.getByRole("button", { name: "Invite Member" })).toBeVisible();
  await page.getByRole("button", { name: "Add clients for Read Only" }).click();
  const pick = page.getByRole("dialog", { name: "Read Only's clients" });
  await pick.getByRole("checkbox", { name: "E2E Test Client" }).click();
  // Closing it saves too.
  await page.keyboard.press("Escape");
  await expect(pick).toHaveCount(0);
  await expect(page.locator(".crow", { hasText: member.email })).toContainText("No clients");
  await admin.from("staff_client_access").insert({ membership_id: member.membershipId, client_id: frank.clientId });
  await page.reload();
  await page.getByRole("navigation", { name: "Settings sections" }).getByRole("link", { name: "Clients" }).click();
  // On the Clients page before reading its rows (Users lists clients' people too).
  await expect(page.getByRole("heading", { name: "Client Access" })).toBeVisible();
  await expect(page.locator(".crow", { hasText: "E2E Test Client" })).toContainText("Read Only");
});

// One place on the team per person (phase76, reported directly: someone was
// listed twice). A second active team membership is refused, however it's
// made: inviting again says so plainly.
test("someone already on the team can't be given a second place on it", async ({ page, frank }) => {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const second = await admin.from("memberships").insert({ agency_id: frank.agencyId, user_id: staffId, role: "user", client_id: null }).select("id");
  expect(second.error?.code).toBe("23505");

  // An Owner, who can invite.
  await admin.from("memberships").update({ role: "owner" }).eq("agency_id", frank.agencyId).eq("user_id", staffId).is("client_id", null);
  await frank.loginAsStaff(page);
  const res = await page.request.post(`${APP_URL}/api/team/invite`, {
    data: { agencyId: frank.agencyId, email: frank.staffEmail, role: "user", clientIds: [] },
  });
  expect(res.status()).toBe(409);
  expect((await res.json()).error).toContain("already on the team");
});

// Under "Invited" (direct instruction): whether the person's link still works.
test("a pending invite says until when its link works, or that it's expired", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await setStaffRole(frank, "owner");
  const a = await seedMember(frank, { role: "user", name: "Fresh Invite", pending: true });
  const b = await seedMember(frank, { role: "admin", name: "Old Invite", pending: true });
  const me = await staffUserId(frank);
  for (const [m, hours] of [[a, 40], [b, -60]] as const) {
    await admin.from("invites").insert({ membership_id: m.membershipId, token_hash: createHash("sha256").update(randomBytes(32)).digest("hex"), expires_at: new Date(Date.now() + hours * 3600e3).toISOString(), created_by: me });
  }
  try {
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(APP_URL + "/settings/team");
    await expect(page.locator(".crow", { hasText: "Old Invite" }).locator(".invnote")).toContainText(/^Link expired .+\. Resend it$/, { timeout: 20_000 });
    await expect(page.locator(".crow", { hasText: "Fresh Invite" }).locator(".invnote")).toContainText(/^Link works until /);
  } finally {
    await deleteAccount(a.userId); await deleteAccount(b.userId);
  }
});

// Each client's own people on Users too, under the team (direct
// instruction): joined or invited, their client linked, an invite's Resend
// and Revoke in its dropdown.
test("Users lists each client's people, invited ones with Resend and Revoke", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const email = `e2e-cm-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.invalid`;
  const { data: u } = await admin.auth.admin.createUser({ email, email_confirm: true });
  try {
    await admin.from("users").insert({ tour_seen_at: TOUR_SEEN, team_role: "content", id: u.user!.id, email, name: "Ivy Invitee" });
    const { data: m, error } = await admin
      .from("memberships")
      .insert({ agency_id: frank.agencyId, user_id: u.user!.id, role: "user", client_id: frank.clientId, accepted_at: null, invited_at: new Date().toISOString() })
      .select("id")
      .single();
    if (error) throw error;
    const { error: inviteError } = await admin.from("invites").insert({
      membership_id: m!.id,
      token_hash: `e2e-cm-${Date.now()}`,
      expires_at: new Date(Date.now() + 5 * 86_400e3).toISOString(),
      created_by: await staffUserId(frank),
    });
    if (inviteError) throw inviteError;
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/team`);
    // One list (direct instruction): its title the workspace's, pills for
    // All, the team and the clients' people.
    await expect(page.getByRole("heading", { name: "E2E Test Agency Team Members" })).toBeVisible({ timeout: 15_000 });
    // A dropdown now, and the columns sort (direct instruction, 29 Dec 2026).
    const show = page.getByRole("button", { name: /^Show / });
    await expect(show).toHaveText("All (3)");
    // Oldest first to begin with (direct instruction).
    const dateHead = page.getByRole("button", { name: "Sort by Date Added" });
    await expect(dateHead.locator("svg")).toHaveAttribute("data-dir", "asc");
    await show.click();
    await expect(page.getByRole("option")).toHaveText(["All (3)", "E2E Test Agency (1)", "Client (2)"]);
    await page.getByRole("option", { name: "Client (2)" }).click();
    await expect(page.locator(".crow:not(.head)")).toHaveCount(2);
    await show.click();
    await page.getByRole("option", { name: "All (3)" }).click();
    // Sorted by name; each with the date they were added.
    const nameHead = page.getByRole("button", { name: "Sort by Name" });
    await nameHead.click();
    await nameHead.click();
    await expect(nameHead.locator("svg")).toHaveAttribute("data-dir", "desc");
    await expect(dateHead.locator("svg")).toHaveAttribute("data-dir", "none");
    await expect(page.locator(".crow:not(.head)").first()).toContainText("Ivy Invitee");
    await expect(page.locator(".crow.head")).toContainText("Date Added");
    // Reset, only while it's sorted or narrowed, puts both back.
    await show.click();
    await page.getByRole("option", { name: "Client (2)" }).click();
    const reset = page.locator(".filters").getByRole("button", { name: "Reset", exact: true });
    await reset.click();
    await expect(show).toHaveText("All (3)");
    await expect(dateHead.locator("svg")).toHaveAttribute("data-dir", "asc");
    await expect(reset).toHaveCount(0);
    const joined = page.locator(".crow", { hasText: frank.clientEmail });
    await expect(joined).toContainText("Active");
    await expect(joined.getByRole("link", { name: "E2E Test Client" })).toHaveAttribute("href", `/clients/${frank.clientId}`);
    const invited = page.locator(".crow", { hasText: email });
    await expect(invited).toContainText("Invited");
    await expect(invited.locator(".invnote")).toContainText("Link works until");
    await invited.getByRole("button", { name: /^Ivy Invitee: Client\. Change$/ }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["Resend Invite", "Revoke Invite"]);
    await page.getByRole("menuitem", { name: "Revoke Invite" }).click();
    await expect(invited).toHaveCount(0);
  } finally {
    await deleteAccount(u.user!.id);
  }
});

// Every Admin adds, edits and removes Users and Clients (phase163, direct
// instruction), not other Admins or Owners.
test("an Admin deactivates, reactivates, changes and removes a User, and can't touch an Admin or an Owner", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await setStaffRole(frank, "admin");
  const user = await seedMember(frank, { role: "user", name: "Uma User" });
  await seedMember(frank, { role: "admin", name: "Ada Admin" });
  await seedMember(frank, { role: "owner", name: "Otto Owner" });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/settings/team`);
  const row = page.locator(".crow", { hasText: user.email });
  await expect(row).toBeVisible();
  await expect(page.getByRole("button", { name: /^Ada Admin: .+\. Change$/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Otto Owner: .+\. Change$/ })).toHaveCount(0);

  await openMenu(page, "Uma User");
  await page.getByRole("menuitem", { name: "Deactivate" }).click();
  await expect(row).toContainText("Deactivated");
  await expect.poll(async () => (await admin.from("memberships").select("removed_at").eq("id", user.membershipId).single()).data!.removed_at).not.toBeNull();
  await openMenu(page, "Uma User");
  await page.getByRole("menuitem", { name: "Reactivate" }).click();
  await expect.poll(async () => (await admin.from("memberships").select("removed_at").eq("id", user.membershipId).single()).data!.removed_at).toBeNull();

  // Made a Client of the client, then removed.
  await openMenu(page, "Uma User");
  const types = await page.getByRole("menuitem").allTextContents();
  expect(types.join("|")).not.toMatch(/Owner|Admin/);
  await page.keyboard.press("Escape");
  await openMenu(page, "Uma User");
  await page.getByRole("menuitem", { name: "Remove from Team" }).click();
  await page.getByRole("button", { name: /^Remove/ }).last().click();
  await expect
    .poll(async () => (await admin.from("memberships").select("removed_permanently_at").eq("id", user.membershipId).single()).data!.removed_permanently_at)
    .not.toBeNull();
});

// A Client who's joined can be removed too (direct instruction), by an Owner
// or an Admin: access goes, and their name comes off the review link's list.
test("an Owner and an Admin remove a Client who has joined", async ({ page, frank }) => {
  async function seedClient(name: string) {
    const member = await seedMember(frank, { role: "user", name });
    // As a Client of the fixture's client, joined (the trigger adds them to its review list).
    await admin.from("memberships").update({ client_id: frank.clientId }).eq("id", member.membershipId);
    return member;
  }
  const first = await seedClient("Client Gone");
  const second = await seedClient("Client Also Gone");

  for (const [role, member] of [["owner", first], ["admin", second]] as const) {
    await setStaffRole(frank, role);
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/team/users`);
    const row = page.locator('.crow[data-kind="client"]', { hasText: member.email });
    await row.getByRole("button", { name: /Client/ }).click();
    await page.getByRole("menuitem", { name: "Remove from Team" }).click();
    const confirm = page.getByRole("dialog", { name: "Remove from team?" });
    await expect(confirm).toContainText("their name comes off E2E Test Client's review links");
    await confirm.getByRole("button", { name: "Remove from Team" }).click();
    await expect(page.getByRole("status")).toHaveText(`${role === "owner" ? "Client Gone" : "Client Also Gone"} removed from the team`);
    await expect(row).toHaveCount(0);

    const { data: m } = await admin.from("memberships").select("removed_at, removed_permanently_at").eq("id", member.membershipId).single();
    expect(m!.removed_at).not.toBeNull();
    expect(m!.removed_permanently_at).not.toBeNull();
    const { data: contact } = await admin.from("client_contacts").select("archived_at").eq("client_id", frank.clientId).eq("email", member.email).single();
    expect(contact!.archived_at).not.toBeNull();
    await page.context().clearCookies();
  }
});

// Someone on two clients is one person (reported directly, 8 Dec 2026: they
// showed twice), listed once with both clients, removable from each; and
// the team's role types under their names.
test("someone on two clients shows once with both, and the team's role types show under their names", async ({ page, frank }) => {
  const clientUser = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
  const { data: other } = await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Another Client" }).select("id").single();
  await admin.from("memberships").insert({ agency_id: frank.agencyId, user_id: clientUser, client_id: other!.id, role: "user", accepted_at: new Date().toISOString() });
  await admin.from("users").update({ designation: "Head of Design" }).eq("email", frank.staffEmail);

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/settings/team`);
  const rows = page.locator('.crow[data-kind="client"]', { hasText: frank.clientEmail });
  await expect(rows).toHaveCount(1, { timeout: 20_000 });
  await expect(rows.locator(".clientlink")).toHaveText(["Another Client", "E2E Test Client"]);
  await expect(page.getByRole("button", { name: /^Show / })).toHaveText("All (2)");
  // Its menu: off each client on its own.
  await rows.getByRole("button", { name: /Change$/ }).click();
  await expect(page.getByRole("menuitem", { name: "Remove from Another Client" })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "Remove from E2E Test Client" })).toBeVisible();
  await page.keyboard.press("Escape");

  // The fixture's staff: their role type alone, not their designation too
  // (direct instruction, 8 Dec 2026).
  const staffRow = page.locator('.crow[data-kind="team"]', { hasText: "E2E Staff" });
  await expect(staffRow).toContainText("Content");
  await expect(staffRow).not.toContainText("Head of Design");
});

// Asked directly (29 Dec 2026): by role type, alphabetical, and by name within each.
test("Users sort by role type, then name, with no role type and clients' people last", async ({ page, frank }) => {
  const people = [["Zed Content", "content"], ["Una Nothing", null], ["Lara Lead", "leadership"], ["Abe Content", "content"], ["Dan Design", "design"]] as const;
  const made: string[] = [];
  try {
    for (const [name, team_role] of people) {
      const m = await seedMember(frank, { role: "user", name });
      made.push(m.userId);
      expect((await admin.from("users").update({ team_role }).eq("id", m.userId)).error).toBeNull();
    }
    await admin.from("users").update({ team_role: "strategy" }).eq("email", frank.staffEmail);
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/team/users`);
    const names = page.locator(".crow:not(.head) .nm");
    await expect(names).toHaveCount(7, { timeout: 15_000 });
    await page.getByRole("button", { name: "Sort", exact: true }).click();
    await page.getByRole("button", { name: "Role Type", exact: true }).click();
    await page.keyboard.press("Escape");
    await expect(names).toHaveText(["Abe Content", "Zed Content", "Dan Design", "Lara Lead", "E2E Staff", "Una Nothing", "E2E Client User"]);
    // By role: the Admin, the Users, then the client's person.
    await page.getByRole("button", { name: "Sort by Role", exact: true }).click();
    await expect(names).toHaveText(["E2E Staff", "Abe Content", "Dan Design", "Lara Lead", "Una Nothing", "Zed Content", "E2E Client User"]);
    // The headings stay as the page scrolls, in a wide window and a narrow one.
    for (const width of [1440, 1000]) {
      await page.setViewportSize({ width, height: 420 });
      const head = page.locator(".crow.head");
      const before = (await head.boundingBox())!.y;
      await page.locator(".crow").last().scrollIntoViewIfNeeded();
      await expect(page.locator(".crow").last()).toBeInViewport();
      await expect(head).toBeInViewport({ ratio: 0.5 });
      expect((await head.boundingBox())!.y).toBeLessThanOrEqual(before);
    }
  } finally {
    await admin.from("users").update({ team_role: "content" }).eq("email", frank.staffEmail);
    for (const id of made) await deleteAccount(id);
  }
});
