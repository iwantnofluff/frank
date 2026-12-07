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
  await expect(tabs(page)).toHaveText(["Main Table"], { timeout: 20_000 });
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
  await expect(tabs(page)).toHaveText(["Main Table", "Design Review"], { timeout: 20_000 });
  expect((await admin.from("calendar_views").select("id").eq("agency_id", frank.agencyId)).data!.length).toBe(1);

  // Taken off the first: it stays on the second.
  await page.locator(".vtab", { hasText: "Design Review" }).click();
  await page.locator('.vtab[aria-selected="true"] .vdots').click();
  await page.locator(".colpop .cpr", { hasText: "Remove from This Project" }).click();
  await expect(tabs(page)).toHaveText(["Main Table"]);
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
  await expect(tabs(page)).toHaveText(["Main Table"]);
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
