import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signedIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
  return c;
};
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
const idOf = async (email: string) => (await admin.from("users").select("id").eq("email", email).single()).data!.id as string;

// The day's work in order, by role (decided directly, 28 Dec 2026): the
// rules themselves are lib/todo.test.ts's.
test("To Do gives each person their next steps, most urgent first, and puts one off until tomorrow", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const [staffId, clientId] = await Promise.all([idOf(frank.staffEmail), idOf(frank.clientEmail)]);
  await admin.from("creatives").update({ team_user_ids: [] }).eq("id", frank.creativeId);
  const base = { project_id: frank.projectId, format: "ig_feed", formats: ["ig_feed"], created_by: staffId, team_user_ids: [staffId] };
  const { data: made, error } = await admin
    .from("creatives")
    .insert([
      { ...base, name: "Bare Post", stage: 2, scheduled_at: inDays(3) },
      { ...base, name: "Asked About", stage: 4, scheduled_at: inDays(2) },
      { ...base, name: "Long Gone", stage: 2, scheduled_at: inDays(-40) },
    ])
    .select("id, name");
  expect(error).toBeNull();
  const id = (name: string) => made!.find((c) => c.name === name)!.id as string;
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const said = await client.from("comments").insert({ creative_id: id("Asked About"), author_id: clientId, body: "Can the logo be bigger?", visibility: "public" }).select("id").single();
  expect(said.error).toBeNull();
  const role = async (team_role: string | null) => expect((await admin.from("users").update({ team_role }).eq("id", staffId)).error).toBeNull();
  // The account is reused by other tests: its own role goes back after.
  const { data: before } = await admin.from("users").select("team_role").eq("id", staffId).single();
  await role("content");

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/home`);
  await page.getByRole("button", { name: "Mine" }).click();
  const todo = page.getByRole("region", { name: "To Do (Today)" });
  const held = page.getByRole("region", { name: "To Do (Hold)" });
  const steps = todo.locator(".home-todo b");
  // On their own, nobody else has the design role: both parts are theirs.
  await expect(steps).toHaveText(["Reply to the client", "Write the copy and add the artwork"], { timeout: 15_000 });
  await expect(todo.locator("li").first()).toContainText("They commented today");
  await expect(todo.locator("li a").first()).toHaveAttribute("href", `/creatives/${id("Asked About")}?comment=${said.data!.id}`);

  // On hold: in the block beside it, still there after a reload, and back when asked.
  await todo.getByRole("button", { name: /^Hold: Write the copy/ }).click();
  await expect(steps).toHaveText(["Reply to the client"]);
  await page.reload();
  await expect(steps).toHaveText(["Reply to the client"], { timeout: 15_000 });
  await expect(held.locator("li b")).toHaveText(["Write the copy and add the artwork"]);
  await held.getByRole("button", { name: /^Bring Back/ }).click();
  await expect(held).toContainText("Nothing on hold");
  await expect(steps).toHaveText(["Reply to the client", "Write the copy and add the artwork"]);

  // Long past its date, apart.
  await todo.getByRole("button", { name: /^Clear Up/ }).click();
  await expect(steps).toHaveText(["Move it, cancel it or mark it live"]);
  await expect(todo).toContainText("Long Gone");

  // Everyone's says who for.
  await page.getByRole("button", { name: "Everyone’s" }).click();
  await expect(todo.locator("li", { hasText: "Bare Post" })).toContainText(/ · for \w+/);

  // Done, it goes.
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  expect((await staff.from("comments").insert({ creative_id: id("Asked About"), author_id: staffId, body: "Yes, done", visibility: "public", parent_id: said.data!.id })).error).toBeNull();
  await page.reload();
  await expect(todo.locator("li", { hasText: "Bare Post" })).toBeVisible({ timeout: 15_000 });
  await expect(todo).not.toContainText("Reply to the client");

  // A person's own: only for a post they can see, never a client's or for someone else.
  const row = { creative_id: id("Bare Post"), kind: "content", until: inDays(1) };
  expect((await client.from("todo_put_off").insert({ ...row, user_id: clientId })).error).not.toBeNull();
  expect((await staff.from("todo_put_off").insert({ ...row, user_id: clientId })).error).not.toBeNull();
  expect((await staff.from("todo_put_off").insert({ ...row, user_id: staffId })).error).toBeNull();
  expect((await client.from("todo_put_off").select("creative_id")).data).toEqual([]);
  expect((await admin.from("todo_put_off").select("agency_id").eq("user_id", staffId)).data).toEqual([{ agency_id: frank.agencyId }]);
  await role(before!.team_role as string | null);
});

// By position (decided directly, 29 Dec 2026): a Production lead sees a busy
// video they aren't on, an i says how the list is made, and only an Owner
// or Admin says who leads.
test("a Team lead's To Do has their role's busy posts, and only Owners and Admins set who leads", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const [staffId, clientId] = await Promise.all([idOf(frank.staffEmail), idOf(frank.clientEmail)]);
  await admin.from("creatives").update({ team_user_ids: [] }).eq("id", frank.creativeId);
  const { data: before } = await admin.from("users").select("team_role").eq("id", staffId).single();
  const { data: seat } = await admin.from("memberships").select("id, role").eq("user_id", staffId).eq("agency_id", frank.agencyId).single();
  const { data: theirs } = await admin.from("memberships").select("id").eq("user_id", clientId).eq("agency_id", frank.agencyId).limit(1).single();
  const isLead = async () => (await admin.from("memberships").select("is_lead").eq("id", seat!.id).single()).data!.is_lead as boolean;
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  try {
    expect((await admin.from("users").update({ team_role: "production" }).eq("id", staffId)).error).toBeNull();
    // Someone else's video, not this person's.
    const { data: made, error } = await admin
      .from("creatives")
      .insert([
        { project_id: frank.projectId, format: "ig_reel", formats: ["ig_reel"], created_by: staffId, team_user_ids: [], name: "Busy Video", stage: 2, scheduled_at: inDays(5) },
        { project_id: frank.projectId, format: "ig_reel", formats: ["ig_reel"], created_by: staffId, team_user_ids: [], name: "Quiet Video", stage: 2, scheduled_at: inDays(5) },
      ])
      .select("id, name");
    expect(error).toBeNull();
    const busy = made!.find((c) => c.name === "Busy Video")!.id as string;
    const said = await staff.from("comments").insert(Array.from({ length: 6 }, (_, i) => ({ creative_id: busy, author_id: staffId, body: `Trim the opening, take ${i + 1}`, visibility: "private" }))).select("id");
    expect(said.error).toBeNull();

    // A client can't, nor a User; an Owner or Admin can, for themselves too, never for a client.
    expect((await client.rpc("set_team_lead", { p_membership_id: seat!.id, p_lead: true })).error).not.toBeNull();
    expect((await admin.from("memberships").update({ role: "user" }).eq("id", seat!.id)).error).toBeNull();
    expect((await staff.rpc("set_team_lead", { p_membership_id: seat!.id, p_lead: true })).error).not.toBeNull();
    await staff.from("memberships").update({ is_lead: true }).eq("id", seat!.id);
    expect(await isLead()).toBe(false);
    expect((await admin.from("memberships").update({ role: "admin" }).eq("id", seat!.id)).error).toBeNull();
    expect((await staff.rpc("set_team_lead", { p_membership_id: theirs!.id, p_lead: true })).error).not.toBeNull();

    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/settings/team/users`);
    const lead = page.getByRole("switch", { name: /leads Production$/ });
    await lead.click();
    await expect(lead).toHaveAttribute("aria-checked", "true");
    await expect.poll(isLead).toBe(true);

    await page.goto(`${APP_URL}/home`);
    const todo = page.getByRole("region", { name: "To Do (Today)" });
    await expect(todo.locator(".home-todo b")).toHaveText(["Work through 6 open comments"], { timeout: 15_000 });
    await expect(todo.locator("li")).toContainText("nobody on it yet");
    await todo.getByRole("button", { name: "About To Do (Today)" }).hover();
    await expect(page.getByRole("tooltip")).toContainText("As a Team lead");
    await expect(page.getByRole("tooltip")).toContainText("5 or more open comments");

    // Settled, they no longer count.
    expect((await staff.from("comments").update({ resolved_at: new Date().toISOString(), resolved_by: staffId }).eq("id", said.data![0].id).select("id")).error).toBeNull();
    expect((await staff.from("comments").update({ resolved_at: new Date().toISOString(), resolved_by: staffId }).eq("id", said.data![1].id).select("id")).error).toBeNull();
    await page.reload();
    await expect(todo).toContainText("Nothing to do right now", { timeout: 15_000 });
  } finally {
    await admin.from("users").update({ team_role: before!.team_role }).eq("id", staffId);
    await admin.from("memberships").update({ role: seat!.role, is_lead: false }).eq("id", seat!.id);
  }
});
