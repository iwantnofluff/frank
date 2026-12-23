import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, TOUR_SEEN } from "./fixtures";

// Approval rights per person, per project (phase232, decided directly 22
// Dec 2026): a switch beside each name in Project Settings → People. On for
// the team to begin with, off for a client's people invited from now on
// (those invited before keep theirs). It covers Approve Concept, the final
// Approve, and moving a post to Approved any other way; a review link
// follows the right of the email's person. Owners and Admins switch it.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function signedIn(email: string, password: string): Promise<SupabaseClient> {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return c;
}

test("approval rights: on for the team, off for a newly invited client until switched on", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  // Someone the client invites now: a client person with no approval yet.
  const email = `e2e-approver-${Date.now()}@example.invalid`;
  const password = "E2e-Approver-Test-1234!";
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const newId = u.user!.id;
  await admin.from("users").insert({ id: newId, email, name: "New Client Person", tour_seen_at: TOUR_SEEN });
  const { data: mem, error: memError } = await admin
    .from("memberships")
    .insert({ agency_id: frank.agencyId, user_id: newId, client_id: frank.clientId, role: "user", accepted_at: new Date().toISOString() })
    .select("id")
    .single();
  if (memError) throw memError;
  try {
    // A post in Concept, with one written.
    await admin.from("creatives").update({ stage: 1, concept: "A warm kitchen at dawn" }).eq("id", frank.creativeId);

    // Project Settings → People: the team's switch on, the client person
    // from before on, the new one off.
    await frank.loginAsStaff(page);
    await page.goto(`/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "E2E Test Project" });
    await expect(dialog.getByRole("switch", { name: "E2E Staff can approve" })).toHaveAttribute("aria-checked", "true");
    const newSwitch = dialog.getByRole("switch", { name: "New Client Person can approve" });
    await expect(newSwitch).toHaveAttribute("aria-checked", "false");

    // The new person: no Approve Concept on the post, and the database refuses.
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const theirs = await ctx.newPage();
    await theirs.goto("/login");
    await theirs.fill('input[type="email"]', email);
    await theirs.fill('input[type="password"]', password);
    await theirs.click('button[type="submit"]');
    await theirs.waitForURL(/\/(dashboard|projects|clients)/);
    await theirs.goto(`/creatives/${frank.creativeId}`);
    await expect(theirs.getByText("A warm kitchen at dawn").first()).toBeVisible({ timeout: 20_000 });
    await expect(theirs.getByRole("button", { name: "Approve Concept" })).toHaveCount(0);
    const asNew = await signedIn(email, password);
    const refused = await asNew.rpc("approve_concept", { p_creative_id: frank.creativeId });
    expect(refused.error?.message).toContain("approval rights");
    expect((await admin.from("creatives").select("stage").eq("id", frank.creativeId).single()).data!.stage).toBe(1);

    // Switched on by the Admin: Approve Concept shows, and works.
    await newSwitch.click();
    await expect(newSwitch).toHaveAttribute("aria-checked", "true");
    await expect
      .poll(async () => (await admin.from("project_approvers").select("can_approve").eq("project_id", frank.projectId).eq("user_id", newId).maybeSingle()).data?.can_approve)
      .toBe(true);
    await theirs.reload();
    await theirs.getByRole("button", { name: "Approve Concept" }).first().click();
    await expect.poll(async () => (await admin.from("creatives").select("stage").eq("id", frank.creativeId).single()).data!.stage).toBe(2);
    await ctx.close();

    // The team switched off: no moving a post to Approved, by any route.
    await admin.from("creatives").update({ stage: 4 }).eq("id", frank.creativeId);
    const staffSwitch = dialog.getByRole("switch", { name: "E2E Staff can approve" });
    await staffSwitch.click();
    await expect(staffSwitch).toHaveAttribute("aria-checked", "false");
    const staff = await signedIn(frank.staffEmail, frank.staffPassword);
    await expect
      .poll(async () => (await staff.rpc("i_can_approve", { p_project_id: frank.projectId })).data)
      .toBe(false);
    expect((await staff.rpc("approve_post", { p_creative_id: frank.creativeId })).error?.message).toContain("approval rights");
    expect((await staff.rpc("set_creative_stage", { p_creative_id: frank.creativeId, p_stage: 5, p_status_id: null })).error?.message).toContain("approval rights");
    expect((await staff.from("creatives").update({ stage: 6 }).eq("id", frank.creativeId).select("id")).error?.message).toContain("approval rights");
    // Other moves are as before.
    expect((await staff.rpc("set_creative_stage", { p_creative_id: frank.creativeId, p_stage: 3, p_status_id: null })).error).toBeNull();
    expect((await admin.from("creatives").select("stage").eq("id", frank.creativeId).single()).data!.stage).toBe(3);

    // Only Owners and Admins switch it.
    const asClient = await signedIn(frank.clientEmail, frank.clientPassword);
    expect(
      (await asClient.rpc("set_project_approver", { p_project_id: frank.projectId, p_user_id: newId, p_can_approve: false })).error,
    ).not.toBeNull();
  } finally {
    await admin.from("project_approvers").delete().eq("user_id", newId);
    await admin.from("project_access").delete().eq("membership_id", mem!.id);
    await admin.from("client_contacts").delete().eq("email", email);
    await admin.from("memberships").delete().eq("id", mem!.id);
    await admin.from("users").delete().eq("id", newId);
    await admin.auth.admin.deleteUser(newId);
  }
});

test("a review link approves only for someone with approval rights", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const clientId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id as string;
  // The fixture's client person on the link's list, switched off here.
  await frank.createClientContact("E2E Client User", frank.clientEmail);
  await admin.from("creatives").update({ stage: 4 }).eq("id", frank.creativeId);
  const token = `e2e-approve-${Date.now()}`;
  const { error } = await admin
    .from("shared_links")
    .insert({ agency_id: frank.agencyId, project_id: frank.projectId, token, scope: "all", requires_passcode: false, can_approve: true, created_by: staffId });
  if (error) throw error;
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  expect((await staff.rpc("set_project_approver", { p_project_id: frank.projectId, p_user_id: clientId, p_can_approve: false })).error).toBeNull();

  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  const tryApprove = () =>
    anon.rpc("submit_shared_approval", {
      p_token: token,
      p_passcode: null,
      p_creative_id: frank.creativeId,
      p_guest_name: "E2E Client User",
      p_guest_email: frank.clientEmail,
    });
  expect((await tryApprove()).data?.status).toBe("not_approver");

  // On the link: Approve is off for them, saying why.
  await page.goto(`/review/${token}`);
  const picker = page.getByRole("combobox").filter({ has: page.locator("option", { hasText: "E2E Client User" }) }).first();
  await picker.selectOption({ label: "E2E Client User" });
  await expect(page.getByRole("button", { name: "Approve", exact: true })).toBeDisabled();
  await expect(page.getByText("doesn't have approval rights on this project")).toBeVisible();

  // Switched on: it approves.
  expect((await staff.rpc("set_project_approver", { p_project_id: frank.projectId, p_user_id: clientId, p_can_approve: true })).error).toBeNull();
  expect((await tryApprove()).data?.status).toBe("ok");
  expect((await admin.from("creatives").select("stage").eq("id", frank.creativeId).single()).data!.stage).toBe(5);
});

// Both levels (phase234, decided directly 22 Dec 2026): a client person's
// right is set once in Client Settings → People, for all the client's
// projects; a project can set its own, which stays when the client-wide
// one changes, and Reset goes back to it.
test("approval rights: client-wide in Client Settings, a project's own choice kept, Reset goes back", async ({ page, frank }) => {
  test.setTimeout(150_000);
  // Invited, no account yet (they approve by picking their name on a link).
  const email = `e2e-clientwide-${Date.now()}@example.invalid`;
  const { data: u } = await admin.auth.admin.createUser({ email, password: "E2e-Clientwide-1234!", email_confirm: true });
  const newId = u.user!.id;
  await admin.from("users").insert({ id: newId, email, name: "Wide Client Person", tour_seen_at: TOUR_SEEN });
  const { data: mem, error: memError } = await admin
    .from("memberships")
    .insert({ agency_id: frank.agencyId, user_id: newId, client_id: frank.clientId, role: "user" })
    .select("id")
    .single();
  if (memError) throw memError;
  try {
    await admin.from("project_access").upsert({ membership_id: mem!.id, project_id: frank.projectId }, { onConflict: "membership_id,project_id", ignoreDuplicates: true });
    const staff = await signedIn(frank.staffEmail, frank.staffPassword);
    const right = async () => {
      const { data } = await staff.rpc("project_approval_rights", { p_project_id: frank.projectId });
      return (data as { user_id: string; can_approve: boolean; source: string }[]).find((r) => r.user_id === newId);
    };
    expect(await right()).toEqual({ user_id: newId, can_approve: false, source: "client" });

    // Client Settings → People: switched on for all the client's projects.
    await frank.loginAsStaff(page);
    await page.goto(`/clients/${frank.clientId}/settings/people`);
    const wide = page.getByRole("switch", { name: /^Wide Client Person can approve on all/ });
    await expect(wide).toHaveAttribute("aria-checked", "false");
    await wide.click();
    await expect(wide).toHaveAttribute("aria-checked", "true");
    await expect.poll(async () => (await right())?.can_approve).toBe(true);
    expect((await right())?.source).toBe("client");

    // Project Settings → People: on, from the client.
    await page.goto(`/projects/${frank.projectId}`);
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "E2E Test Project" });
    const here = dialog.getByRole("switch", { name: "Wide Client Person can approve" });
    await expect(here).toHaveAttribute("aria-checked", "true");
    const cell = dialog.locator(".pt-appr").filter({ has: page.getByRole("switch", { name: "Wide Client Person can approve" }) });
    await expect(cell.getByText("From client")).toBeVisible();

    // Switched off on this project: its own now, with Reset.
    await here.click();
    await expect(here).toHaveAttribute("aria-checked", "false");
    await expect(dialog.getByRole("button", { name: "Reset Wide Client Person's approval here" })).toBeVisible();
    await expect.poll(async () => (await right())?.source).toBe("project");

    // The client-wide one changed again: this project keeps its own.
    expect((await staff.rpc("set_client_approver", { p_membership_id: mem!.id, p_can_approve: false })).error).toBeNull();
    expect((await staff.rpc("set_client_approver", { p_membership_id: mem!.id, p_can_approve: true })).error).toBeNull();
    expect(await right()).toEqual({ user_id: newId, can_approve: false, source: "project" });

    // Reset: back to the client's, on.
    await dialog.getByRole("button", { name: "Reset Wide Client Person's approval here" }).click();
    await expect(here).toHaveAttribute("aria-checked", "true");
    await expect(cell.getByText("From client")).toBeVisible();
    expect(await right()).toEqual({ user_id: newId, can_approve: true, source: "client" });

    // Only Owners and Admins; and never the team's (that's per project).
    const asClient = await signedIn(frank.clientEmail, frank.clientPassword);
    expect((await asClient.rpc("set_client_approver", { p_membership_id: mem!.id, p_can_approve: false })).error).not.toBeNull();
    expect((await asClient.rpc("clear_project_approver", { p_project_id: frank.projectId, p_user_id: newId })).error).not.toBeNull();
    const staffMem = (await admin.from("memberships").select("id").eq("agency_id", frank.agencyId).is("client_id", null).limit(1).single()).data!.id;
    expect((await staff.rpc("set_client_approver", { p_membership_id: staffMem, p_can_approve: false })).error?.message).toContain("set on each project");
  } finally {
    await admin.from("project_approvers").delete().eq("user_id", newId);
    await admin.from("project_access").delete().eq("membership_id", mem!.id);
    await admin.from("client_contacts").delete().eq("email", email);
    await admin.from("memberships").delete().eq("id", mem!.id);
    await admin.from("users").delete().eq("id", newId);
    await admin.auth.admin.deleteUser(newId);
  }
});
