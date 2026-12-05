import { test, expect, APP_URL } from "./fixtures";
import { admin } from "./sweep";

// The header (direct instruction): no "Preview as", a working search for
// clients and projects, and Help in the bell's place.

test("search lists matching clients and projects, marked as such, and opens one", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await expect(page.getByText("Preview as")).toHaveCount(0);

  // ⌘K jumps into search from anywhere.
  await page.keyboard.press("Meta+k");
  const box = page.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
  await expect(box).toBeFocused();
  await box.fill("e2e test");
  const results = page.getByRole("listbox", { name: "Search results" });
  const client = results.getByRole("option", { name: /E2E Test Client\s*Client$/ });
  // The project itself, not a post in it (whose line names the project too).
  const project = results.getByRole("option", { name: /E2E Test Project/ }).filter({ has: page.locator(".gsearch-kind", { hasText: /^Project$/ }) });
  await expect(client).toBeVisible();
  await expect(project).toContainText("Project");
  // A project shows its client.
  await expect(project).toContainText("E2E Test Client");

  // Arrow keys and Enter open the one chosen.
  await box.press("ArrowDown");
  await expect(project).toHaveAttribute("aria-selected", "true");
  await box.press("Enter");
  await page.waitForURL(`${APP_URL}/projects/${frank.projectId}`);

  // Nothing matching says so.
  await box.fill("zzqx");
  await expect(page.getByRole("listbox", { name: "Search results" })).toContainText("No page, client, project or post called that.");
});

// Posts by their name too (direct instruction), with their client and
// project; a client finds their own, never another client's or an Idea.
test("search finds posts by name and opens one; a client finds only theirs", async ({ page, browser, frank }) => {
  const named = await frank.createCreativeAtStage(4, "Searchable Hamper Reveal");
  const idea = await frank.createCreativeAtStage(1, "Searchable Hamper Idea");
  // An Idea has no date.
  await admin.from("creatives").update({ scheduled_at: null, due_on: null }).eq("id", idea);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  const box = page.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
  const results = page.getByRole("listbox", { name: "Search results" });
  await box.fill("hamper reveal");
  const post = results.getByRole("option", { name: /Searchable Hamper Reveal/ });
  await expect(post).toContainText("E2E Test Client · E2E Test Project");
  await expect(post.locator(".gsearch-kind")).toHaveText("Post");
  await post.click();
  await page.waitForURL(`${APP_URL}/creatives/${named}`);

  const ctx = await browser.newContext();
  const c = await ctx.newPage();
  await frank.loginAsClient(c);
  await c.goto(`${APP_URL}/dashboard`);
  const cbox = c.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
  await cbox.fill("searchable hamper");
  const cresults = c.getByRole("listbox", { name: "Search results" });
  await expect(cresults.getByRole("option", { name: /Searchable Hamper Reveal/ })).toBeVisible();
  await expect(cresults.getByRole("option", { name: /Searchable Hamper Idea/ })).toHaveCount(0);
  await ctx.close();
});

test("search opens pages, and finds projects by their type", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const box = page.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
  const results = page.getByRole("listbox", { name: "Search results" });

  // "Clients" opens the clients list, marked Page, first.
  await box.fill("Clients");
  const first = results.getByRole("option").first();
  await expect(first).toContainText("Clients");
  await expect(first.locator(".gsearch-kind")).toHaveText("Page");
  await box.press("Enter");
  await page.waitForURL(`${APP_URL}/dashboard`);

  // "planner" lists the Content Planner projects, with their client.
  await box.fill("planner");
  const project = results.getByRole("option", { name: /E2E Test Project/ });
  await expect(project).toContainText("E2E Test Client · Content Planner");
  await expect(project.locator(".gsearch-kind")).toHaveText("Project");

  // A client's Client Settings pages, and Settings' own.
  await box.fill("knowledge");
  // Knowledge's page is Discovery (direct instruction); its section still finds it.
  await expect(results.getByRole("option", { name: /Discovery\s*E2E Test Client · Client Settings/ })).toBeVisible();
  await expect(results.getByRole("option", { name: /Reference Material\s*Workspace Settings · Knowledge/ })).toBeVisible();
  await results.getByRole("option", { name: /Discovery\s*E2E Test Client · Client Settings/ }).click();
  await page.waitForURL(`${APP_URL}/clients/${frank.clientId}/settings/knowledge`);
});

test("a client's own people find no Settings pages, but their Knowledge", async ({ page, frank }) => {
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/dashboard`);
  const box = page.getByRole("combobox", { name: "Search pages, clients, projects and posts" });
  const results = page.getByRole("listbox", { name: "Search results" });
  await box.fill("knowledge");
  // Knowledge's page is Discovery (direct instruction); its section still finds it.
  await expect(results.getByRole("option", { name: /Discovery\s*E2E Test Client · Client Settings/ })).toBeVisible();
  await expect(results.getByRole("option", { name: /Settings · Knowledge/ })).toHaveCount(0);
});

test("Ask Frank opens from the header: topics, categories, articles and search", async ({ page, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const help = page.getByRole("complementary", { name: "Ask Frank" });
  await expect(help).toContainText("Explore Topics");

  // A topic opens its article; Back returns.
  await help.getByRole("button", { name: "Draft Copy with Frank" }).click();
  await expect(help.getByRole("heading", { name: "Draft Copy with Frank" })).toBeVisible();
  await help.getByRole("button", { name: "Back" }).click();
  await expect(help).toContainText("Categories");

  // A category lists its articles, each of which opens.
  await help.getByRole("button", { name: "Clients and Client Settings" }).click();
  await help.getByRole("button", { name: /Connect a Client's Instagram/ }).click();
  await expect(help.getByRole("heading", { name: "Two ways to connect" })).toBeVisible();
  await help.getByRole("button", { name: "Back" }).click();
  await help.getByRole("button", { name: "Back" }).click();

  // Search finds articles by what's in them.
  await help.getByRole("searchbox", { name: "Search topics" }).fill("passcode");
  await expect(help.getByRole("button", { name: /Send Posts to Your Client for Review/ })).toBeVisible();

  await help.getByRole("button", { name: "Close Ask Frank" }).click();
  await expect(help).toHaveCount(0);
});

// What a client sees is the team's article; signed in against a review
// link is the client's (direct instruction). Each finds only its own.
test("Ask Frank's client-view article is the team's, and signed in or link the client's", async ({ page, browser, frank }) => {
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  await page.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const help = page.getByRole("complementary", { name: "Ask Frank" });
  await help.getByRole("button", { name: "Your Team" }).click();
  await help.getByRole("button", { name: /What Your Clients See When They Sign In/ }).click();
  await expect(help.getByRole("heading", { name: "A post's page" })).toBeVisible();
  await help.getByRole("button", { name: "Back" }).click();
  await help.getByRole("button", { name: "Back" }).click();
  await help.getByRole("button", { name: "Reviews and Approvals" }).click();
  await expect(help.getByRole("button", { name: /Send Posts to Your Client for Review/ })).toBeVisible();
  await expect(help.getByRole("button", { name: /Signed In or Using a Review Link/ })).toHaveCount(0);

  const ctx = await browser.newContext();
  const c = await ctx.newPage();
  await frank.loginAsClient(c);
  await c.goto(`${APP_URL}/dashboard`);
  await c.getByRole("button", { name: "Ask Frank", exact: true }).click();
  const chelp = c.getByRole("complementary", { name: "Ask Frank" });
  await chelp.getByRole("button", { name: "Reviews and Approvals" }).click();
  await chelp.getByRole("button", { name: /Signed In or Using a Review Link/ }).click();
  await expect(chelp.getByRole("heading", { name: "On a review link" })).toBeVisible();
  await chelp.getByRole("button", { name: "Back" }).click();
  await chelp.getByRole("button", { name: "Back" }).click();
  await chelp.getByRole("button", { name: "Your Team" }).click();
  await expect(chelp.getByRole("button", { name: /Roles: Who Can Do What/ })).toBeVisible();
  await expect(chelp.getByRole("button", { name: /What Your Clients See When They Sign In/ })).toHaveCount(0);
  await chelp.getByRole("button", { name: "Back" }).click();
  await chelp.getByRole("searchbox", { name: "Search topics" }).fill("sign in");
  await expect(chelp.getByRole("button", { name: /Signed In or Using a Review Link/ })).toBeVisible();
  await expect(chelp.getByRole("button", { name: /What Your Clients See When They Sign In/ })).toHaveCount(0);
  await ctx.close();
});

// The top bar's icons (direct instruction, 5 Dec 2026): each keeps its
// background while its panel is open, mouse or not; your picture's menu
// closes on a second click, as the others do.
test("open top-bar panels keep their icon lit, and the picture's menu closes on a second click", async ({ page, frank }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  const bg = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).backgroundColor);
  const bell = page.getByRole("button", { name: "Notifications", exact: true });
  await bell.click({ timeout: 20_000 });
  await page.mouse.move(700, 600);
  await expect.poll(() => bg(".topbar > .bell[aria-label^='Notifications']")).toBe("rgba(255, 255, 255, 0.14)");
  await bell.click();
  await page.mouse.move(700, 600);
  await expect.poll(() => bg(".topbar > .bell[aria-label^='Notifications']")).toBe("rgba(0, 0, 0, 0)");
  await page.locator(".topbar .helpbtn").click();
  await page.mouse.move(700, 600);
  await expect.poll(() => bg(".topbar .helpbtn")).toBe("rgba(255, 255, 255, 0.14)");
  await page.locator(".topbar .helpbtn").click();

  const me = page.getByRole("button", { name: /^Your account/ });
  await me.click();
  await expect(page.getByRole("menu", { name: "Your account" })).toBeVisible();
  await expect(me).toHaveAttribute("aria-expanded", "true");
  await me.click();
  await expect(page.getByRole("menu", { name: "Your account" })).toHaveCount(0);
  await expect(me).toHaveAttribute("aria-expanded", "false");
});
