import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL } from "./fixtures";

// A saved view on more than one project (phase199, decided directly 7 Dec
// 2026): from a project's Views +, one of your own views is added to it;
// from My Profile → My Views, a view is put on more of your projects or
// taken off one. It stays one view: renamed or saved over on one project,
// every project it's on has the change. Only your own views are yours to
// add.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const tabs = (page: Page) => page.locator(".viewbar .vtab");

test("a view made on one project is added to another, renamed there, and taken off one", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { data: other } = await admin
    .from("projects")
    .insert({ client_id: frank.clientId, name: "Second Planner", delivery: "scheduled" })
    .select("id")
    .single();
  const b = other!.id as string;
  const links = async (viewId: string) =>
    ((await admin.from("calendar_view_projects").select("project_id").eq("view_id", viewId)).data ?? []).map((r) => r.project_id).sort();

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  // On the first project, + with no views yet says so, then saves one.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.locator(".vadd").click({ timeout: 20_000 });
  const win = page.getByRole("dialog");
  await expect(win.getByRole("group", { name: "Your views" })).toContainText("None to add");
  await page.fill("#viewName", "Design Pass");
  await win.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "Design Pass" })).toBeVisible();
  const view = (await admin.from("calendar_views").select("id").eq("agency_id", frank.agencyId).eq("name", "Design Pass").single()).data!.id as string;
  expect(await links(view)).toEqual([frank.projectId]);

  // On the second project, + offers it; added, it opens.
  await page.goto(`${APP_URL}/projects/${b}`);
  await expect(tabs(page)).toHaveText(["Main"], { timeout: 20_000 });
  await page.locator(".vadd").click();
  await win.getByRole("button", { name: "Add Design Pass" }).click();
  await expect(win).toHaveCount(0);
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "Design Pass" })).toBeVisible();
  expect(await links(view)).toEqual([frank.projectId, b].sort());
  // + no longer offers it here.
  await page.locator(".vadd").click();
  await expect(win.getByRole("button", { name: "Add Design Pass" })).toHaveCount(0);
  await win.getByRole("button", { name: "Cancel" }).click();

  // Renamed on the second: one view, renamed on the first too.
  await page.locator('.vtab[aria-selected="true"] .vdots').click();
  await page.locator(".colpop .cpr", { hasText: "Rename" }).click();
  await page.fill("#viewName", "Design Review");
  await win.getByRole("button", { name: "Rename" }).click();
  await expect(page.locator(".vtab", { hasText: "Design Review" })).toBeVisible();
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await expect(tabs(page)).toHaveText(["Main", "Design Review"], { timeout: 20_000 });
  expect((await admin.from("calendar_views").select("id").eq("agency_id", frank.agencyId)).data!.length).toBe(1);

  // Taken off the first: it stays on the second.
  await page.locator(".vtab", { hasText: "Design Review" }).click();
  await page.locator('.vtab[aria-selected="true"] .vdots').click();
  await page.locator(".colpop .cpr", { hasText: "Remove from This Project" }).click();
  await expect(tabs(page)).toHaveText(["Main"]);
  expect(await links(view)).toEqual([b]);

  // My Profile → My Views: on the second only; added back to the first, then off the second.
  await page.goto(`${APP_URL}/profile/views`);
  const mine = page.getByRole("group", { name: "Design Review" });
  await expect(mine.locator(".myview-p")).toHaveText(["E2E Test Client · Second Planner"], { timeout: 20_000 });
  await mine.getByRole("button", { name: "Add to Projects" }).click();
  await mine.getByLabel("E2E Test Client · E2E Test Project").check();
  await mine.getByRole("button", { name: "Add", exact: true }).click();
  await expect(mine.locator(".myview-p")).toHaveCount(2);
  await mine.getByRole("button", { name: "Take Design Review off Second Planner" }).click();
  await expect(mine.locator(".myview-p")).toHaveText(["E2E Test Client · E2E Test Project"]);
  expect(await links(view)).toEqual([frank.projectId]);

  // On the one project left, Delete deletes it.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.locator(".vtab", { hasText: "Design Review" }).click({ timeout: 20_000 });
  await page.locator('.vtab[aria-selected="true"] .vdots').click();
  await page.locator(".colpop .cpr", { hasText: /^Delete$/ }).click();
  await expect(tabs(page)).toHaveText(["Main"]);
  await expect.poll(async () => (await admin.from("calendar_views").select("id").eq("id", view)).data!.length).toBe(0);
});

test("only your own views go on projects, of their own kind, and clients see none of it", async ({ frank }) => {
  const signIn = async (email: string, password: string) => {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email, password });
    return c;
  };
  const ids = async (email: string) => (await admin.from("users").select("id").eq("email", email).single()).data!.id as string;
  const staffId = await ids(frank.staffEmail);
  const clientUserId = await ids(frank.clientEmail);
  const continuous = await frank.createContinuousProject();
  const { data: { id: second } } = (await admin.from("projects").insert({ client_id: frank.clientId, name: "Other Planner", delivery: "scheduled" }).select("id").single()) as { data: { id: string } };
  const make = async (by: string, name: string) =>
    (await admin
      .from("calendar_views")
      .insert({ agency_id: frank.agencyId, table_type: "scheduled", project_id: frank.projectId, name, column_order: [], created_by: by })
      .select("id")
      .single()).data!.id as string;
  const mineView = await make(staffId, "Mine");
  const theirs = await make(clientUserId, "Someone else's");
  const staff = await signIn(frank.staffEmail, frank.staffPassword);

  // Someone else's view: refused.
  expect((await staff.from("calendar_view_projects").insert({ view_id: theirs, project_id: second })).error).not.toBeNull();
  // Mine onto a project of the other kind: refused.
  expect((await staff.from("calendar_view_projects").insert({ view_id: mineView, project_id: continuous })).error).not.toBeNull();
  // Mine onto another planner: fine.
  expect((await staff.from("calendar_view_projects").insert({ view_id: mineView, project_id: second }).select("project_id")).data).toHaveLength(1);
  // A client reads none of it.
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect((await client.from("calendar_view_projects").select("view_id")).data ?? []).toEqual([]);
  expect((await client.from("calendar_view_projects").insert({ view_id: mineView, project_id: second })).error).not.toBeNull();
});

// A view public or private (phase200, decided directly 7 Dec 2026): public
// to start; private, seen by its maker only; only its maker says which.
test("a view saved private shows a lock and goes public from its menu or My Views", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.locator(".vadd").click({ timeout: 20_000 });
  const win = page.getByRole("dialog");
  // Public to start.
  await expect(win.getByLabel("Private")).not.toBeChecked();
  await page.fill("#viewName", "Just Mine");
  await win.getByLabel("Private").check();
  await win.getByRole("button", { name: "Save", exact: true }).click();
  const tab = page.locator(".vtab", { hasText: "Just Mine" });
  await expect(tab.getByRole("img", { name: "Private" })).toBeVisible();
  const row = async () => (await admin.from("calendar_views").select("id, private").eq("agency_id", frank.agencyId).eq("name", "Just Mine").single()).data!;
  expect((await row()).private).toBe(true);

  // Its menu makes it public.
  await page.locator('.vtab[aria-selected="true"] .vdots').click();
  await page.locator(".colpop .cpr", { hasText: "Make Public" }).click();
  await expect(tab.getByRole("img", { name: "Private" })).toHaveCount(0);
  await expect.poll(async () => (await row()).private).toBe(false);

  // My Views makes it private again.
  await page.goto(`${APP_URL}/profile/views`);
  const mine = page.getByRole("group", { name: "Just Mine" });
  await mine.getByLabel("Private").check({ timeout: 20_000 });
  await expect.poll(async () => (await row()).private).toBe(true);
});

test("nobody but its maker sees, changes or deletes a private view, nor says it's private", async ({ frank }) => {
  const signIn = async (email: string, password: string) => {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email, password });
    return c;
  };
  // Someone else's views on the fixture's planner, one private, one public.
  const other = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id as string;
  const make = async (name: string, isPrivate: boolean) =>
    (await admin
      .from("calendar_views")
      .insert({ agency_id: frank.agencyId, table_type: "scheduled", project_id: frank.projectId, name, column_order: [], created_by: other, private: isPrivate })
      .select("id")
      .single()).data!.id as string;
  const hidden = await make("Their Private", true);
  const open = await make("Their Public", false);
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const names = ((await staff.from("calendar_views").select("name")).data ?? []).map((v) => v.name);
  expect(names).toContain("Their Public");
  expect(names).not.toContain("Their Private");
  expect((await staff.from("calendar_views").update({ name: "Hacked" }).eq("id", hidden).select("id")).data ?? []).toHaveLength(0);
  expect((await staff.from("calendar_views").delete().eq("id", hidden).select("id")).data ?? []).toHaveLength(0);
  // A public one of theirs: the team changes it, but can't make it private.
  expect((await staff.from("calendar_views").update({ private: true }).eq("id", open).select("id")).error).not.toBeNull();
  expect((await admin.from("calendar_views").select("name, private").eq("id", hidden).single()).data).toEqual({ name: "Their Private", private: true });
  expect((await admin.from("calendar_views").select("private").eq("id", open).single()).data!.private).toBe(false);
});

// Someone else's public view (phase201, decided directly 7 Dec 2026): only
// its maker or an Owner renames it, deletes it or takes it off a project.
// Only its maker saves over it, Owners included (phase202): anyone else's
// changes go to a new view.
test("only its maker or an Owner renames, deletes or takes off someone else's view", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const signIn = async () => {
    const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
    await c.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
    return c;
  };
  const other = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id as string;
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const { data: second } = await admin.from("projects").insert({ client_id: frank.clientId, name: "Second Planner", delivery: "scheduled" }).select("id").single();
  const make = async (name: string) => {
    const id = (await admin
      .from("calendar_views")
      .insert({ agency_id: frank.agencyId, table_type: "scheduled", project_id: frank.projectId, name, column_order: [], created_by: other })
      .select("id")
      .single()).data!.id as string;
    await admin.from("calendar_view_projects").insert({ view_id: id, project_id: second!.id });
    return id;
  };
  const view = await make("Their View");
  const exists = async () => (await admin.from("calendar_views").select("id").eq("id", view)).data!.length;
  const onSecond = async () => (await admin.from("calendar_view_projects").select("view_id").eq("view_id", view).eq("project_id", second!.id)).data!.length;

  // An Admin (the fixture's staff): none of it.
  const asAdmin = await signIn();
  expect((await asAdmin.from("calendar_views").update({ column_order: ["date"] }).eq("id", view).select("id")).error).not.toBeNull();
  expect((await asAdmin.from("calendar_views").update({ name: "Renamed" }).eq("id", view).select("id")).error).not.toBeNull();
  expect((await asAdmin.from("calendar_view_projects").delete().eq("view_id", view).eq("project_id", second!.id).select("view_id")).data ?? []).toHaveLength(0);
  expect((await asAdmin.from("calendar_views").delete().eq("id", view).select("id")).data ?? []).toHaveLength(0);
  expect(await exists()).toBe(1);
  expect(await onSecond()).toBe(1);
  // And its menu offers only Pin View, anyone's (phase216).
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const tab = page.locator(".viewbar .vtab", { hasText: "Their View" });
  await tab.click({ timeout: 20_000 });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await tab.locator(".vdots").click();
  await expect(page.locator(".colpop .cpr .cn")).toHaveText(["Pin View"]);
  await page.keyboard.press("Escape");
  await page.mouse.click(700, 800);
  // Changed: only Save View, never Save to it.
  await page.getByRole("button", { name: /^Filters/ }).click();
  await page.getByRole("dialog", { name: "Filters" }).getByLabel("Platform").selectOption("linkedin");
  await page.keyboard.press("Escape");
  const split = page.locator(".calbar .split");
  await expect(split.locator(".btn").first()).toHaveText("Save View");
  await split.locator(".split-t").click();
  await expect(page.locator(".colpop .cpr", { hasText: "Save View" })).toBeVisible();
  await expect(page.locator(".colpop .cpr", { hasText: "Save to" })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // An Owner: all three.
  await admin.from("memberships").update({ role: "owner" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  try {
    await page.reload();
    await tab.click({ timeout: 20_000 });
    await expect(tab.locator(".vdots")).toBeVisible();
    const asOwner = await signIn();
    expect((await asOwner.from("calendar_views").update({ filters: { platform: "linkedin" } }).eq("id", view).select("id")).error).not.toBeNull();
    expect((await asOwner.from("calendar_views").update({ name: "Renamed" }).eq("id", view).select("id")).data).toHaveLength(1);
    expect((await asOwner.from("calendar_view_projects").delete().eq("view_id", view).eq("project_id", second!.id).select("view_id")).data).toHaveLength(1);
    expect((await asOwner.from("calendar_views").delete().eq("id", view).select("id")).data).toHaveLength(1);
    expect(await exists()).toBe(0);
  } finally {
    await admin.from("memberships").update({ role: "admin" }).eq("agency_id", frank.agencyId).eq("user_id", staffId);
  }
});

// A project's view tabs dragged into an order (phase231, decided directly
// 21 Dec 2026): anyone on the team, one order for everyone, Main first.
test("anyone on the team drags a project's views into an order everyone sees", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  for (const name of ["Alpha", "Bravo", "Charlie"]) {
    const { error } = await admin
      .from("calendar_views")
      .insert({ agency_id: frank.agencyId, table_type: "scheduled", project_id: frank.projectId, name, column_order: [], created_by: staffId });
    if (error) throw error;
  }
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const tabs = page.locator(".viewbar .vtab");
  // By name until dragged.
  await expect(tabs).toHaveText(["Main", "Alpha", "Bravo", "Charlie"]);
  // Main doesn't move.
  await expect(tabs.first()).not.toHaveAttribute("draggable", "true");

  // Charlie onto Alpha's left half: before it.
  await tabs.nth(3).dragTo(tabs.nth(1), { targetPosition: { x: 4, y: 10 } });
  await expect(tabs).toHaveText(["Main", "Charlie", "Alpha", "Bravo"]);
  // Saved for the project, so it holds on a reload, and for everyone.
  await page.reload();
  await expect(tabs).toHaveText(["Main", "Charlie", "Alpha", "Bravo"]);
  const { data: placed } = await admin
    .from("calendar_view_projects")
    .select("position, calendar_views(name)")
    .eq("project_id", frank.projectId)
    .order("position");
  expect(placed!.map((p) => (p.calendar_views as unknown as { name: string }).name)).toEqual(["Charlie", "Alpha", "Bravo"]);

  // A view added later goes after the ones placed, though first by name.
  const added = await admin
    .from("calendar_views")
    .insert({ agency_id: frank.agencyId, table_type: "scheduled", project_id: frank.projectId, name: "Aardvark", column_order: [], created_by: staffId });
  if (added.error) throw added.error;
  await page.reload();
  await expect(tabs).toHaveText(["Main", "Charlie", "Alpha", "Bravo", "Aardvark"]);

  // A client can't arrange them.
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await client.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const ids = (await admin.from("calendar_view_projects").select("view_id").eq("project_id", frank.projectId)).data!.map((r) => r.view_id);
  expect((await client.rpc("set_view_order", { p_project_id: frank.projectId, p_view_ids: ids })).error).not.toBeNull();
});
