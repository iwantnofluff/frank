import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL, PHONE_VIEWPORT, openFilters, type Frank } from "./fixtures";

// A post's collection (phase262, decided directly, 2 Jan 2027): one list a
// client, one a post, a hidden column, a filter saved with views, set on
// many at once. The team adds; Owners and Admins rename and delete, asked
// first; the client sees it and can't change it.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signIn = async (email: string, password: string): Promise<SupabaseClient> => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email, password });
  return c;
};
const collectionOf = async (id: string) =>
  ((await admin.from("creatives").select("collection:collections(name)").eq("id", id).single()).data as unknown as { collection: { name: string } | null }).collection?.name ?? null;
const addCollection = async (clientId: string, agencyId: string, name: string) =>
  (await admin.from("collections").insert({ client_id: clientId, agency_id: agencyId, name }).select("id").single()).data!.id as string;
const rowOf = (page: Page, name: string) => page.locator("tr[data-row]", { hasText: name });

async function threePosts(frank: Frank) {
  const day = (n: number) => `2027-03-${n}T10:00:00.000Z`;
  await admin.from("creatives").update({ scheduled_at: day(10) }).eq("id", frank.creativeId);
  const second = await frank.createCreativeAtStage(3, "Second Post");
  const third = await frank.createCreativeAtStage(2, "Third Post");
  await admin.from("creatives").update({ scheduled_at: day(11) }).eq("id", second);
  await admin.from("creatives").update({ scheduled_at: day(12) }).eq("id", third);
  return { second, third };
}

test("a collection is added on a post, set on several, filtered by and saved with a view", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const { second, third } = await threePosts(frank);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await expect(rowOf(page, "Second Post")).toBeVisible({ timeout: 20_000 });
  // Hidden to begin with, and no filter until a post has one.
  await expect(page.locator('th[data-col-key="collection"]')).toHaveCount(0);
  await expect((await openFilters(page)).getByText("Collection", { exact: true })).toHaveCount(0);
  await page.keyboard.press("Escape");

  // In the post's window: added by name, saved at once.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.locator("#nbCollection")).toHaveText("None");
  await page.locator("#nbCollection").click();
  const list = page.getByRole("dialog", { name: "Collections" });
  const search = list.getByLabel("Search or add a collection");
  await expect(search).toBeFocused();
  await expect(list).toContainText("None yet");
  await search.fill("Diwali  2027");
  await list.getByRole("button", { name: "Add “Diwali 2027”" }).click();
  await expect(page.locator("#nbCollection")).toHaveText("Diwali 2027");
  await expect.poll(() => collectionOf(frank.creativeId)).toBe("Diwali 2027");
  // The same name again, whatever its capitals, is the one there already.
  await page.locator("#nbCollection").click();
  await search.fill("diwali 2027");
  await expect(list.getByRole("button", { name: /^Add/ })).toHaveCount(0);
  // Escape shuts the list, not the window.
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(page.locator("#nbCollection")).toBeVisible();

  // Its column, from Columns.
  await page.goto(`${APP_URL}/projects/${frank.projectId}?month=2027-03`);
  await page.getByRole("button", { name: /^Columns/ }).click({ timeout: 20_000 });
  await page.getByRole("checkbox", { name: "Show Collection" }).click();
  await page.keyboard.press("Escape");
  const save = page.getByRole("dialog");
  if (await save.locator("#viewName").isVisible().catch(() => false)) await save.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator('th[data-col-key="collection"]')).toBeVisible();
  await expect(rowOf(page, "E2E Test Creative").locator(".colnchip")).toHaveText("Diwali 2027");

  // Two ticked posts at once, by the keys.
  for (const n of ["Second Post", "Third Post"]) await rowOf(page, n).getByRole("checkbox").first().click();
  const bar = page.locator(".selectionbar");
  await bar.getByRole("button", { name: "Collection", exact: true }).click();
  await search.fill("Summer");
  await search.press("Enter");
  await expect.poll(() => collectionOf(second)).toBe("Summer");
  await expect.poll(() => collectionOf(third)).toBe("Summer");
  await expect(bar).toHaveCount(0);
  // Off one, in its cell.
  await rowOf(page, "Third Post").locator(".colncell").click();
  await list.getByRole("button", { name: "No Collection" }).click();
  await expect.poll(() => collectionOf(third)).toBeNull();
  await expect(rowOf(page, "Third Post").locator(".colncell")).toHaveText("+ Add");

  // The filter: one collection, then those without.
  const pick = async (names: string[]) => {
    await (await openFilters(page)).getByRole("button", { name: "Collection", exact: true }).click();
    const pop = page.getByRole("dialog", { name: "Collections", exact: true });
    const all = pop.getByRole("checkbox", { name: "All Collections" });
    if ((await all.getAttribute("aria-checked")) !== "true") await all.click();
    await all.click();
    for (const n of names) {
      // Found by its search.
      await pop.getByLabel("Search collections").fill(n.slice(0, 4).toUpperCase());
      await expect(all).toHaveCount(0);
      await pop.getByRole("checkbox", { name: n, exact: true }).click();
    }
    await pop.getByRole("button", { name: "Done" }).click();
  };
  await pick(["Diwali 2027"]);
  await expect(page.locator("tr[data-row]")).toHaveCount(1);
  await expect(rowOf(page, "E2E Test Creative")).toHaveCount(1);
  await pick(["Summer", "No Collection"]);
  await expect(rowOf(page, "E2E Test Creative")).toHaveCount(0);
  await expect(rowOf(page, "Second Post")).toHaveCount(1);
  await expect(rowOf(page, "Third Post")).toHaveCount(1);
  // On the Calendar too.
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Calendar", exact: true }).click();
  await expect(page.getByText("Second Post").first()).toBeVisible();
  await expect(page.getByText("E2E Test Creative")).toHaveCount(0);
  await page.getByRole("button", { name: "Table", exact: true }).click();

  // Saved with a view, and read back by it.
  await page.locator(".calbar .split .btn").first().click();
  await page.fill("#viewName", "Summer and none");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "Summer and none" })).toBeVisible();
  await page.locator(".vtab", { hasText: "Main" }).click();
  await expect(rowOf(page, "E2E Test Creative")).toHaveCount(1);
  await page.locator(".vtab", { hasText: "Summer and none" }).click();
  await expect(rowOf(page, "E2E Test Creative")).toHaveCount(0);
  await expect(rowOf(page, "Second Post")).toHaveCount(1);
  // Nothing changed since: no Save offered.
  await expect(page.locator(".calbar .split")).toHaveCount(0);

  // A copy keeps it.
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const { data: made, error } = await staff.rpc("duplicate_creatives", { p_creative_ids: [second] });
  expect(error).toBeNull();
  expect(await collectionOf((made as string[])[0])).toBe("Summer");
});

test("Owners and Admins rename and delete a collection, asked first; its posts stay", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { second } = await threePosts(frank);
  const diwali = await addCollection(frank.clientId, frank.agencyId, "Diwali 27");
  await addCollection(frank.clientId, frank.agencyId, "Launch");
  await admin.from("creatives").update({ collection_id: diwali }).in("id", [frank.creativeId, second]);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Brief" }).click();
  const field = page.locator("#nbCollection");
  const list = page.getByRole("dialog", { name: "Collections" });
  await field.click();
  await list.getByRole("button", { name: "Rename Diwali 27" }).click();
  // A name it has already is refused, and said.
  await list.getByLabel("Collection name").fill("launch");
  await list.getByRole("button", { name: "Save" }).click();
  await expect(list).toContainText("There's already a collection with that name");
  await list.getByLabel("Collection name").fill("Diwali 2027");
  await list.getByLabel("Collection name").press("Enter");
  await expect(list.getByRole("button", { name: "Rename Diwali 2027" })).toBeVisible();
  await expect(field).toHaveText("Diwali 2027");
  expect(await collectionOf(second)).toBe("Diwali 2027");

  // Cancel keeps it.
  await list.getByRole("button", { name: "Delete Diwali 2027" }).click();
  const sure = page.getByRole("dialog", { name: "Delete Collection?" });
  await expect(sure).toContainText("comes off the 2 posts it's on");
  await sure.getByRole("button", { name: "Cancel" }).click();
  await expect(sure).toHaveCount(0);
  expect(await collectionOf(second)).toBe("Diwali 2027");
  await field.click();
  await list.getByRole("button", { name: "Delete Diwali 2027" }).click();
  await sure.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(sure).toHaveCount(0);
  await expect(field).toHaveText("None");
  const { data: left } = await admin.from("creatives").select("id, collection_id").in("id", [frank.creativeId, second]);
  expect(left!.map((p) => p.collection_id)).toEqual([null, null]);
});

test("a collection is the client's own: who reads, adds, renames and deletes it", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await threePosts(frank);
  const launch = await addCollection(frank.clientId, frank.agencyId, "Launch");
  await admin.from("creatives").update({ collection_id: launch }).eq("id", frank.creativeId);
  const { data: other } = await admin.from("clients").insert({ agency_id: frank.agencyId, name: "Other Client" }).select("id").single();
  const theirs = await addCollection(other!.id, frank.agencyId, "Theirs");
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;

  // The client: its own list read, nothing written.
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect((await client.from("collections").select("name")).data).toEqual([{ name: "Launch" }]);
  expect((await client.from("collections").insert({ client_id: frank.clientId, name: "Mine" })).error).not.toBeNull();
  expect((await client.from("collections").update({ name: "Mine" }).eq("id", launch).select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("collections").delete().eq("id", launch).select("id")).data ?? []).toHaveLength(0);
  expect((await client.from("creatives").update({ collection_id: null }).eq("id", frank.creativeId).select("id")).data ?? []).toHaveLength(0);

  // A User on this client: adds one here, not on a client they're not on;
  // renames and deletes none.
  const { data: member } = await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId).select("id").single();
  expect((await admin.from("staff_client_access").insert({ agency_id: frank.agencyId, membership_id: member!.id, client_id: frank.clientId })).error).toBeNull();
  // On the project already, perhaps, from being on its team.
  await admin.from("project_access").upsert({ agency_id: frank.agencyId, membership_id: member!.id, project_id: frank.projectId }, { onConflict: "membership_id,project_id" });
  const user = await signIn(frank.staffEmail, frank.staffPassword);
  expect((await user.from("collections").select("name")).data).toEqual([{ name: "Launch" }]);
  const { data: added, error } = await user.from("collections").insert({ client_id: frank.clientId, name: " Spring   Sale " }).select("id, name, created_by").single();
  expect(error).toBeNull();
  expect(added).toMatchObject({ name: "Spring Sale", created_by: staffId });
  expect((await user.from("collections").insert({ client_id: other!.id, name: "Not theirs" })).error).not.toBeNull();
  expect((await user.from("collections").update({ name: "No" }).eq("id", launch).select("id")).data ?? []).toHaveLength(0);
  expect((await user.from("collections").delete().eq("id", launch).select("id")).data ?? []).toHaveLength(0);
  expect((await user.from("creatives").update({ collection_id: added!.id }).eq("id", frank.creativeId).select("id")).data).toHaveLength(1);
  // Another client's is refused on a post, whoever asks.
  expect((await admin.from("creatives").update({ collection_id: theirs }).eq("id", frank.creativeId)).error?.message).toContain("isn't one of this client's");

  // Their own, they delete; the client's other, as above, they don't.
  const { data: own } = await user.from("collections").insert({ client_id: frank.clientId, name: "A mistake" }).select("id").single();
  expect((await user.from("collections").delete().eq("id", own!.id).select("id")).data).toHaveLength(1);
  // And their list has a bin on theirs alone, and no pencil.
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.locator("#nbCollection").click();
  const list = page.getByRole("dialog", { name: "Collections" });
  await expect(list.getByRole("button", { name: "Launch", exact: true })).toBeVisible();
  await expect(list.locator(".colnact")).toHaveCount(1);
  await expect(list.getByRole("button", { name: "Delete Spring Sale" })).toBeVisible();

  // A project moved to another client takes its posts' collections along.
  await admin.from("memberships").update({ role: "admin" }).eq("id", member!.id);
  const boss = await signIn(frank.staffEmail, frank.staffPassword);
  expect((await boss.rpc("move_project_to_client", { p_project_id: frank.projectId, p_client_id: other!.id })).error).toBeNull();
  expect(await collectionOf(frank.creativeId)).toBe("Spring Sale");
  const { data: lists } = await admin.from("collections").select("name, client_id").eq("agency_id", frank.agencyId).order("name");
  expect(lists!.filter((c) => c.client_id === other!.id).map((c) => c.name)).toEqual(["Spring Sale", "Theirs"]);
});

test("a Project's collections: read by the client, filtered on the Timeline and the phone", async ({ page, browser, frank }) => {
  test.setTimeout(150_000);
  const project = await frank.createContinuousProject();
  const launch = await addCollection(frank.clientId, frank.agencyId, "Autumn and winter launch across every marketplace");
  const a = await frank.createContinuousCreative(project, { name: "In it", dueOn: "2027-03-02" });
  await frank.createContinuousCreative(project, { name: "Not in it", dueOn: "2027-03-04" });
  await admin.from("creatives").update({ collection_id: launch }).eq("id", a);
  // Its column on for everyone, as Settings would.
  const order = ["date", "creative", "collection", "type", "status"];
  await admin.from("projects").update({ default_column_order: order, default_hidden_columns: [] }).eq("id", project);

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  const pill = rowOf(page, "Not in it").locator("xpath=..").locator(".colnchip");
  await expect(pill).toHaveText("Autumn and winter launch across every marketplace", { timeout: 20_000 });
  await expect(page.locator(".colncell")).toHaveCount(0);

  const only = async (p: Page) => {
    await (await openFilters(p)).getByRole("button", { name: "Collection", exact: true }).click();
    const pop = p.getByRole("dialog", { name: "Collections", exact: true });
    await pop.getByRole("checkbox", { name: "No Collection" }).click();
    await pop.getByRole("button", { name: "Done" }).click();
    await p.keyboard.press("Escape");
  };
  await page.getByRole("button", { name: "Timeline", exact: true }).click();
  await expect(page.locator(".tl-post")).toHaveCount(2);
  await only(page);
  await expect(page.locator(".tl-post")).toHaveCount(1);
  await expect(page.locator(".tl-post")).toContainText("In it");

  // A long name stays on one line of its button.
  const button = (await openFilters(page)).getByRole("button", { name: "Collection", exact: true });
  expect((await button.boundingBox())!.height).toBeLessThan(36);

  const context = await browser.newContext({ viewport: PHONE_VIEWPORT, hasTouch: true, isMobile: true });
  const phone = await context.newPage();
  await frank.loginAsStaff(phone);
  await phone.goto(`${APP_URL}/projects/${project}?month=2027-03`);
  await expect(phone.getByText("Not in it")).toBeVisible({ timeout: 20_000 });
  await only(phone);
  await expect(phone.getByText("Not in it")).toHaveCount(0);
  await expect(phone.getByText("In it", { exact: true })).toBeVisible();
  await context.close();
});

test("Project Settings lists the client's collections, to add, rename, sort and delete", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await threePosts(frank);
  const spring = await addCollection(frank.clientId, frank.agencyId, "Spring");
  await admin.from("collections").update({ last_used_at: "2026-10-05T10:00:00Z", created_at: "2026-09-01T10:00:00Z" }).eq("id", spring);
  const launch = await addCollection(frank.clientId, frank.agencyId, "Launch");
  // On a post of another of the client's projects too: counted with the rest.
  const { data: second } = await admin.from("projects").insert({ client_id: frank.clientId, name: "Second Planner", delivery: "scheduled" }).select("id").single();
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { error } = await admin.from("creatives").insert({ project_id: second!.id, name: "Elsewhere", format: "ig_feed", stage: 1, collection_id: launch, created_by: staffId });
  expect(error).toBeNull();
  await admin.from("creatives").update({ collection_id: launch }).eq("id", frank.creativeId);
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByRole("button", { name: "Settings", exact: true }).click({ timeout: 20_000 });
  const table = page.getByRole("table", { name: "Collections" });
  const rows = table.locator(".pt-row:not(.pt-head)");
  await expect(rows).toHaveCount(2);
  // The latest used first.
  await expect(rows.first()).toContainText("Launch");
  await expect(rows.first().getByRole("cell").nth(2)).toHaveText("2");
  await expect(rows.nth(1)).toContainText("1 Sep 2026");
  await expect(rows.nth(1)).toContainText("5 Oct 2026");
  await table.getByRole("button", { name: "Sort by Posts" }).click();
  await table.getByRole("button", { name: "Sort by Posts" }).click();
  await expect(rows.first()).toContainText("Spring");

  const add = page.getByLabel("New collection");
  await add.fill("launch");
  await expect(page.getByText("has that one already")).toBeVisible();
  await expect(page.getByRole("button", { name: "Add", exact: true })).toBeDisabled();
  await add.fill("Winter");
  await add.press("Enter");
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: "Winter" })).toContainText("Not yet");
  await table.getByRole("button", { name: "Rename Winter" }).click();
  await table.getByLabel("Collection name").fill("Winter 2027");
  await table.getByLabel("Collection name").press("Enter");
  await expect(rows.filter({ hasText: "Winter 2027" })).toHaveCount(1);
  await table.getByRole("button", { name: "Delete Launch" }).click();
  const sure = page.getByRole("dialog", { name: "Delete Collection?" });
  await expect(sure).toContainText("comes off the 2 posts it's on");
  await sure.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(rows).toHaveCount(2);
  expect(await collectionOf(frank.creativeId)).toBeNull();
});

test("one not used for a month is asked about, to its maker and the Admins: kept, deleted or later", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id as string;
  const make = async (name: string, used: number, more: object = {}) => {
    const id = await addCollection(frank.clientId, frank.agencyId, name);
    await admin.from("collections").update({ last_used_at: ago(used), ...more }).eq("id", id);
    return id;
  };
  const old = await make("Old one", 40);
  await make("Recent", 10);
  const mine = await make("Mine, old", 50, { created_by: staffId });
  const running = await make("Still to come", 1);
  await make("Kept last week", 60, { kept_at: ago(7) });
  await admin.from("creatives").update({ collection_id: running, scheduled_at: new Date(Date.now() + 5 * 86_400_000).toISOString() }).eq("id", frank.creativeId);
  await admin.from("collections").update({ last_used_at: ago(45) }).eq("id", running);

  // An Admin: every one unused; a User only their own; a client none.
  const names = async (c: SupabaseClient) => ((await c.rpc("unused_collections")).data as { name: string }[]).map((r) => r.name).sort();
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  expect(await names(staff)).toEqual(["Mine, old", "Old one"]);
  const { data: member } = await admin.from("memberships").update({ role: "user" }).eq("agency_id", frank.agencyId).eq("user_id", staffId).select("id").single();
  await admin.from("staff_client_access").insert({ agency_id: frank.agencyId, membership_id: member!.id, client_id: frank.clientId });
  expect(await names(staff)).toEqual(["Mine, old"]);
  expect((await staff.rpc("keep_collections", { p_ids: [old] })).data).toBe(0);
  await admin.from("memberships").update({ role: "admin" }).eq("id", member!.id);
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect(await names(client)).toEqual([]);
  expect((await client.rpc("collections_overview", { p_client_id: frank.clientId })).data).toEqual([]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const ask = page.getByRole("dialog", { name: "Still Need These Collections?" });
  await expect(ask).toBeVisible({ timeout: 30_000 });
  await expect(ask.locator("li")).toHaveCount(2);
  // Later: not again today.
  await ask.getByRole("button", { name: "Later" }).click();
  await expect(ask).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(6000);
  await expect(ask).toHaveCount(0);
  // Tomorrow, asked again.
  await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("frank.collectionsAskedOn")).forEach((k) => localStorage.removeItem(k)));
  await page.reload();
  await expect(ask).toBeVisible({ timeout: 30_000 });
  await ask.getByRole("button", { name: "Keep Old one" }).click();
  const one = page.getByRole("dialog", { name: "Still Need This Collection?" });
  await expect(one.locator("li")).toHaveCount(1);
  await one.getByRole("button", { name: "Delete Mine, old" }).click();
  const sure = page.getByRole("dialog", { name: "Delete Collection?" });
  await expect(sure).toContainText("It isn't on any posts");
  await sure.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(one).toHaveCount(0);
  expect((await admin.from("collections").select("id").eq("id", mine)).data).toHaveLength(0);
  expect(await names(staff)).toEqual([]);
});
