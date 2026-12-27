import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Projects starred (phase213, decided directly 11 Dec 2026), after their
// name on their client's page: each person's own, shown on the rail below
// a separator named Starred, in the order starred; the project you're on
// above it unless it's starred. Every project on the rail shows its
// client's name above its own.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signedIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  await c.auth.signInWithPassword({ email, password });
  return c;
};

test("a project is starred from its client's page, sits on the rail below the separator, and is unstarred on that page", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const { data: second } = await admin
    .from("projects")
    .insert({ agency_id: frank.agencyId, client_id: frank.clientId, name: "Second Plan", delivery: "scheduled" })
    .select("id")
    .single();
  await frank.loginAsStaff(page);
  const rail = page.getByRole("navigation", { name: "Main" });
  // On the client's page, a star after a project's name, on hover.
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  const projectRow = page.locator(".crow", { hasText: "E2E Test Project" });
  const star = projectRow.getByRole("button", { name: "Star E2E Test Project" });
  await expect(star).toHaveCSS("opacity", "0", { timeout: 20_000 });
  await projectRow.hover();
  await expect(star).toHaveCSS("opacity", "1");
  await star.click();
  // Starred: it stays shown, and doesn't open the project.
  await expect(projectRow.getByRole("button", { name: "Unstar E2E Test Project" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(new RegExp(`/clients/${frank.clientId}$`));
  const starredList = rail.getByLabel("Starred clients and projects");
  await expect(starredList.locator(".rail-proj")).toHaveCount(1);
  // Unnamed; its star in its icon's corner, inside the icon's square.
  await expect(rail.getByText("Starred", { exact: true })).toHaveCount(0);
  const mark = starredList.locator(".ric .rail-starmark");
  await expect(mark).toHaveCount(1);
  const [ic, mk] = await Promise.all([starredList.locator(".ric").boundingBox(), mark.boundingBox()]);
  expect(mk!.x + mk!.width).toBeLessThanOrEqual(ic!.x + ic!.width);
  expect(mk!.y).toBeGreaterThanOrEqual(ic!.y);
  // Its client's name above its own.
  await expect(starredList.locator(".rlab-client")).toHaveText("E2E Test Client");

  // On its own page: below the separator, lit, not above it too.
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  // Its heading's star, lit (direct instruction, 11 Dec 2026).
  await expect(page.locator(".projhead-name").getByRole("button", { name: "Unstar E2E Test Project" })).toHaveCSS("opacity", "1", { timeout: 20_000 });
  await expect(starredList.locator(".rail-proj")).toHaveCount(1);
  await expect(rail.locator(".rail-sep")).toHaveCount(1);
  await expect(rail.locator(".rail-proj")).toHaveCount(1);
  await expect(starredList.getByRole("link")).toHaveAttribute("aria-current", "true");
  const { data: row } = await admin.from("starred_projects").select("agency_id").eq("project_id", frank.projectId).single();
  expect(row!.agency_id).toBe(frank.agencyId);
  await page.goto(`${APP_URL}/dashboard`);
  await expect(starredList.locator(".rail-proj")).toHaveCount(1, { timeout: 20_000 });

  // Another project, not starred: above the separator, the starred one below.
  await page.goto(`${APP_URL}/projects/${second!.id}`);
  await expect(rail.locator(".rail-proj").first()).toContainText("Second Plan", { timeout: 20_000 });
  const order = () =>
    rail.locator(".rail-proj, .rail-sep").evaluateAll((els) =>
      els.map((e) => (e.classList.contains("rail-sep") ? "—" : (e.querySelector("a")?.getAttribute("title") ?? ""))),
    );
  await expect.poll(order).toEqual(["E2E Test Client Second Plan Planner", "—", "E2E Test Client E2E Test Project Planner"]);

  // Starred from its own heading, shown there on hover, and unstarred again.
  const headStar = page.locator(".projhead-name").getByRole("button", { name: "Star Second Plan" });
  await expect(headStar).toHaveCSS("opacity", "0");
  await page.locator(".projhead-name h1").hover();
  await expect(headStar).toHaveCSS("opacity", "1");
  await headStar.click();
  await expect(starredList.locator(".rail-proj")).toHaveCount(2);
  await page.locator(".projhead-name").getByRole("button", { name: "Unstar Second Plan" }).click();
  await expect(starredList.locator(".rail-proj")).toHaveCount(1);

  // No star button on the rail itself (direct instruction): unstarred on
  // the client's page, it goes, with the separator.
  await expect(rail.locator(".starbtn")).toHaveCount(0);
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await projectRow.hover();
  await projectRow.getByRole("button", { name: "Unstar E2E Test Project" }).click();
  await expect(rail.locator(".rail-sep")).toHaveCount(0);
  await expect((await admin.from("starred_projects").select("project_id").eq("project_id", frank.projectId)).data).toEqual([]);
});

test("a star is the person's own: a client neither sees the team's nor makes one for them", async ({ frank }) => {
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const staffId = (await staff.auth.getUser()).data.user!.id;
  expect((await staff.from("starred_projects").insert({ user_id: staffId, project_id: frank.projectId })).error).toBeNull();
  expect((await staff.from("starred_projects").select("project_id")).data).toEqual([{ project_id: frank.projectId }]);

  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  expect((await client.from("starred_projects").select("project_id")).data).toEqual([]);
  const forged = await client.from("starred_projects").insert({ user_id: staffId, project_id: frank.projectId });
  expect(forged.error).not.toBeNull();
  const unpinOthers = await client.from("starred_projects").delete({ count: "exact" }).eq("user_id", staffId);
  expect(unpinOthers.count ?? 0).toBe(0);
  expect((await admin.from("starred_projects").select("project_id").eq("user_id", staffId)).data).toEqual([{ project_id: frank.projectId }]);
});

// Drawn with the page (direct instruction, 12 Dec 2026: the starred project
// moved into place after the page loaded): the server's own HTML, before
// any script runs, has it below the line and not above it too.
test("the starred projects are in the page as the server sends it", async ({ page, browser, frank }) => {
  test.setTimeout(60_000);
  await frank.loginAsStaff(page);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("starred_projects").insert({ user_id: staffId, project_id: frank.projectId });
  const ctx = await browser.newContext({ javaScriptEnabled: false, storageState: await page.context().storageState(), viewport: { width: 1440, height: 900 } });
  try {
    const p = await ctx.newPage();
    await p.goto(`${APP_URL}/projects/${frank.projectId}`);
    await expect(p.locator(".rail-sep")).toHaveCount(1);
    await expect(p.locator(".rail-stars .rail-proj")).toHaveCount(1);
    await expect(p.locator(".rail-proj")).toHaveCount(1);
  } finally {
    await ctx.close();
  }
});
