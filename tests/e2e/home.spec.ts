import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const signedIn = async (email: string, password: string) => {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { error } = await c.auth.signInWithPassword({ email, password });
  expect(error).toBeNull();
  return c;
};
const inDays = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();

// The team's Home (decided directly, 27 Dec 2026): first after signing in,
// what needs you today, yours or everyone's; a client's people have none.
test("Home shows what's due, waiting and going live, yours or everyone's", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const base = { project_id: frank.projectId, format: "ig_feed", formats: ["ig_feed"], created_by: staffId };
  const { error } = await admin.from("creatives").insert([
    { ...base, name: "Mine Overdue", stage: 3, scheduled_at: inDays(-2), team_user_ids: [staffId] },
    { ...base, name: "Mine Next", stage: 2, scheduled_at: inDays(3), team_user_ids: [staffId] },
    { ...base, name: "Not Mine Overdue", stage: 3, scheduled_at: inDays(-3), team_user_ids: [] },
    { ...base, name: "Already Approved", stage: 5, scheduled_at: inDays(4), team_user_ids: [staffId] },
  ]);
  expect(error).toBeNull();
  // The fixture's own post is with its client: sent nine days ago.
  await admin.from("creative_stage_events").delete().eq("creative_id", frank.creativeId);
  const { error: eventError } = await admin
    .from("creative_stage_events")
    .insert({ agency_id: frank.agencyId, creative_id: frank.creativeId, from_stage: 3, to_stage: 4, at: new Date(Date.now() - 9.5 * 86_400_000).toISOString() });
  expect(eventError).toBeNull();

  // Signing in with nowhere in mind opens Home.
  await page.goto(`${APP_URL}/login`);
  await page.fill('input[type="email"]', frank.staffEmail);
  await page.fill('input[type="password"]', frank.staffPassword);
  await page.click('button[type="submit"]');
  await page.waitForURL(`${APP_URL}/home`, { timeout: 20_000 });

  // On a post, so it starts on yours.
  const posts = page.getByRole("region", { name: "My Posts" });
  await expect(posts.locator(".home-list li")).toHaveCount(1, { timeout: 15_000 });
  await expect(posts).toContainText("Mine Overdue");
  await expect(posts.locator(".home-list .fmtchip")).toHaveText(["Instagram Post"]);
  // Its status under them, from the left.
  const [title, pill] = await Promise.all([".home-what > b", ".stg"].map((s) => posts.locator(".home-list").locator(s).boundingBox()));
  expect(Math.abs(title!.x - pill!.x)).toBeLessThan(1);
  expect(pill!.y).toBeGreaterThan(title!.y + title!.height);
  const stat = (name: string) => page.locator(".home-stats .stat", { hasText: name });
  await expect(stat("Overdue").locator(".n")).toHaveText("1");
  await expect(stat("Due Soon").locator(".n")).toHaveText("1");
  // A count opens its list.
  await stat("Due Soon").click();
  await expect(posts).toContainText("Mine Next");
  await expect(posts).not.toContainText("Already Approved");
  // The missed ones' tab names the month.
  await expect(posts.getByRole("button", { name: /^Missed \([A-Z][a-z]{2}\)/ })).toBeVisible();
  // What goes out includes what's approved.
  const live = page.getByRole("region", { name: "Going Live" });
  // The Board's cards, a column a day, each with its status as a pill.
  const week = live.locator(".home-week");
  await expect(week.locator(".board-col")).toHaveCount(7);
  await expect(week.locator(".board-card", { hasText: "Mine Next" }).locator(".stg")).toHaveText(/^2/);
  await expect(live).toContainText("Mine Next");
  await expect(live).toContainText("Already Approved");
  // Scrolls sideways, and says so by the pointer until it has been.
  expect(await week.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  // Once the last count's block has finished sliding up, or the day moves
  // out from under the pointer.
  const area = page.locator(".home-scroll");
  const at = () => area.evaluate((el) => el.scrollTop);
  await expect.poll(async () => { const was = await at(); await page.waitForTimeout(150); return (await at()) - was; }).toBe(0);
  await week.locator(".board-h").first().hover();
  await expect(page.locator(".scrollhint-tip")).toBeVisible();
  await week.evaluate((el) => el.scrollBy({ left: 300 }));
  await expect(page.locator(".scrollhint-tip")).toHaveCount(0);

  // Everyone's: the other overdue one, and the post with the client.
  await page.getByRole("button", { name: "Everyone’s" }).click();
  const all = page.getByRole("region", { name: "Posts", exact: true });
  await expect(stat("Overdue").locator(".n")).toHaveText("2");
  await stat("Overdue").click();
  await expect(all.locator(".home-list li")).toHaveCount(2);
  const waiting = page.getByRole("region", { name: "In Review" });
  await expect(waiting.locator("li", { hasText: "E2E Test Creative" })).toContainText("9 days");
  // Remembered.
  await page.reload();
  await expect(page.getByRole("button", { name: "Everyone’s" })).toHaveAttribute("aria-pressed", "true");
  // A post opens from its row.
  await waiting.getByRole("link", { name: /E2E Test Creative/ }).click();
  await page.waitForURL(`${APP_URL}/creatives/${frank.creativeId}`);
});

// What needs doing before it's late (phase252): content missing, the
// client's comments not resolved, and what's in Internal Review.
test("the Dashboard shows missing content, open client feedback and what's ready to check", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const base = { project_id: frank.projectId, format: "ig_feed", formats: ["ig_feed"], created_by: staffId, team_user_ids: [staffId] };
  const { data: made, error } = await admin
    .from("creatives")
    .insert([
      { ...base, name: "Bare Post", stage: 2, scheduled_at: inDays(2) },
      { ...base, name: "Written Post", stage: 3, scheduled_at: inDays(3) },
      { ...base, name: "Held Post", stage: 3, scheduled_at: inDays(20) },
      { ...base, name: "Talked About", stage: 4, scheduled_at: inDays(20) },
      { ...base, name: "Settled Post", stage: 5, scheduled_at: inDays(20), approved_at: new Date(Date.now() + 60_000).toISOString() },
    ])
    .select("id, name");
  expect(error).toBeNull();
  const id = (name: string) => made!.find((c) => c.name === name)!.id as string;
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  const client = await signedIn(frank.clientEmail, frank.clientPassword);
  const clientId = (await client.auth.getUser()).data.user!.id;
  expect((await admin.from("copy_versions").insert({ creative_id: id("Written Post"), version_no: 1, fields: { caption: "Hello" }, source: "upload", created_by: staffId })).error).toBeNull();
  const { data: hold } = await admin.from("stage_statuses").select("id").eq("agency_id", frank.agencyId).eq("label", "Hold").is("client_id", null).limit(1).single();
  await admin.from("creatives").update({ status_id: hold!.id }).eq("id", id("Held Post"));
  // The client's comment, an approval's own comment, and one settled by approval.
  const say = async (c: typeof client, creative: string, author: string, body: string, parent?: string) => {
    const r = await c.from("comments").insert({ creative_id: creative, author_id: author, body, visibility: "public", parent_id: parent ?? null }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };
  const thread = await say(client, id("Talked About"), clientId, "Please make the logo bigger");
  await say(client, id("Talked About"), clientId, "Client Approved Concept");
  await say(staff, id("Talked About"), staffId, "A note from the team");
  // (A client can't comment on an approved post, so not as them.)
  await say(admin, id("Settled Post"), clientId, "Said before it was approved");

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/home`);
  await page.getByRole("button", { name: "Mine" }).click();
  const attention = page.getByRole("region", { name: "Missing Content" });
  await expect(attention.locator("li")).toHaveCount(2, { timeout: 15_000 });
  await expect(attention.locator("li", { hasText: "Bare Post" })).toContainText("No artwork or copy yet");
  await expect(attention.locator("li", { hasText: "Written Post" })).toContainText("No artwork yet");
  await expect(attention.locator("li", { hasText: "Written Post" }).locator(".stg")).toHaveText(/^3/);

  // Pointed at, a post's preview opens clear of its whole list, on either
  // side of the page (reported directly, 27 Dec 2026): even the widest, an
  // email's iPad.
  expect((await admin.from("creatives").update({ format: "em_full", formats: ["em_full"] }).eq("id", id("Bare Post"))).error).toBeNull();
  await page.reload();
  await expect(attention.locator("li")).toHaveCount(2, { timeout: 15_000 });
  await page.setViewportSize({ width: 1440, height: 1000 });
  for (const name of ["Missing Content", "Client Feedback"]) {
    const list = page.getByRole("region", { name });
    // Its date and its pill don't open it; its words do.
    await list.locator("li .home-side").first().hover();
    await page.waitForTimeout(400);
    await list.locator("li .stg").first().hover();
    await page.waitForTimeout(400);
    await expect(page.locator(".phonepop")).toHaveCount(0);
    await list.locator("li b").first().hover();
    const card = page.locator(".phonepop");
    await expect(card).toBeVisible();
    if (name === "Missing Content") await expect(card).toHaveClass(/plainpop/);
    await expect
      .poll(async () => {
        const c = (await card.boundingBox())!;
        const l = (await list.boundingBox())!;
        return l.x + l.width <= c.x || l.x >= c.x + c.width;
      })
      .toBe(true);
    await page.mouse.move(5, 5);
    await expect(card).toHaveCount(0);
  }
  // No room beside it: the pointer goes through to the rows it covers.
  await page.setViewportSize({ width: 1000, height: 1000 });
  await attention.locator("li b").first().hover();
  await expect(page.locator(".phonepop.through")).toBeVisible();
  await attention.locator("li .home-where small").last().hover();
  // Its caption: Written Post's.
  await expect(page.locator(".phonepop")).toContainText("Hello");
  await page.mouse.move(5, 5);
  await page.setViewportSize({ width: 1440, height: 1000 });
  // Side by side, the same width.
  const [left, right] = await Promise.all(["Missing Content", "Client Feedback"].map((name) => page.getByRole("region", { name }).boundingBox()));
  expect(Math.abs(left!.width - right!.width)).toBeLessThan(1);

  const review = page.getByRole("region", { name: "In Review" });
  await review.getByRole("button", { name: /^To Check/ }).click();
  await expect(review.locator("li", { hasText: "Written Post" })).toBeVisible();
  await expect(review.locator("li")).toHaveCount(1);

  const feedback = page.getByRole("region", { name: "Client Feedback" });
  await expect(feedback.locator("li")).toHaveCount(1);
  await expect(feedback).toContainText("Please make the logo bigger");
  await expect(feedback.locator("li .stg")).toHaveText(/^4/);
  await expect(feedback).not.toContainText("Replied");
  // The tables' Sort; a dot once it isn't the usual order.
  const sort = feedback.getByRole("button", { name: /^Sort/ });
  await expect(sort).toHaveAccessibleName("Sort");
  await sort.click();
  const orders = page.getByRole("dialog", { name: "Sort" });
  await orders.getByRole("button", { name: "Date", exact: true }).click();
  await orders.getByRole("button", { name: "Date, Newest first" }).click();
  await page.keyboard.press("Escape");
  // The team's reply is said; resolving it takes it off.
  await say(staff, id("Talked About"), staffId, "On it", thread);
  await page.reload();
  await expect(feedback).toContainText("Replied", { timeout: 15_000 });
  // The order picked is remembered.
  await expect(sort).toHaveAccessibleName("Sort, some on");
  await feedback.getByRole("link").click();
  await page.waitForURL(`**/creatives/${id("Talked About")}*`);
  await expect(page.locator(".cmt.act", { hasText: "Please make the logo bigger" })).toBeVisible({ timeout: 20_000 });
  expect((await staff.from("comments").update({ resolved_at: new Date().toISOString(), resolved_by: staffId }).eq("id", thread)).error).toBeNull();
  await page.goto(`${APP_URL}/home`);
  await expect(feedback).toContainText("No client comments to deal with.", { timeout: 15_000 });
});

test("clients and projects are starred into Favourites, each person's own", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  // From Clients.
  await page.goto(`${APP_URL}/dashboard`);
  const row = page.locator(".crow", { hasText: "E2E Test Client" });
  await row.hover();
  await row.getByRole("button", { name: "Star E2E Test Client" }).click();
  await expect(row.getByRole("button", { name: "Unstar E2E Test Client" })).toBeVisible();
  await expect(page).toHaveURL(`${APP_URL}/dashboard`);
  // On the rail, below the line; on its own page, there and not above it too.
  const rail = page.getByRole("navigation", { name: "Main" });
  const starred = rail.getByLabel("Starred clients and projects");
  await expect(starred.getByRole("link", { name: "E2E Test Client Projects" })).toBeVisible();
  await starred.getByRole("link").click();
  await page.waitForURL(`${APP_URL}/clients/${frank.clientId}`);
  await expect(starred.getByRole("link")).toHaveAttribute("aria-current", "true");
  await expect(rail.getByRole("link", { name: "E2E Test Client Projects" })).toHaveCount(1);
  // And a project, on Home itself.
  await page.goto(`${APP_URL}/home`);
  await page.getByRole("button", { name: "Mine" }).click();
  await expect(page.getByRole("region", { name: "My Clients & Projects", exact: true })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: "Everyone’s" }).click();
  const places = page.getByRole("region", { name: "Clients & Projects", exact: true });
  await expect(places.locator("li")).toHaveCount(1, { timeout: 15_000 });
  // Each tab says what it lists, and each row which kind it is.
  await expect(places).toContainText("Your favourite clients and projects.");
  await expect(places.locator('.home-kind[title="Client"]')).toHaveCount(1);
  await places.getByRole("button", { name: "Projects" }).click();
  await places.locator("li", { hasText: "E2E Test Project" }).hover();
  await places.getByRole("button", { name: "Star E2E Test Project" }).click();
  await expect(places.getByRole("button", { name: "Unstar E2E Test Project" })).toBeVisible();
  await places.getByRole("button", { name: "Favourites" }).click();
  await expect(places.locator(".home-what b")).toHaveText(["E2E Test Client", "E2E Test Project"]);
  await places.getByRole("button", { name: "Unstar E2E Test Client" }).click();
  await expect(places.locator(".home-what b")).toHaveText(["E2E Test Project"]);
});

test("a client's people have no Home, and can't read what's behind it", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/home`);
  await page.waitForURL(`${APP_URL}/dashboard`);
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Dashboard" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Star / })).toHaveCount(0);

  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const clientId = (await admin.from("users").select("id").eq("email", frank.clientEmail).single()).data!.id;
  const theirs = await signedIn(frank.clientEmail, frank.clientPassword);
  const staff = await signedIn(frank.staffEmail, frank.staffPassword);
  // When a post was sent: the team only.
  expect((await theirs.rpc("review_sent_at")).data).toEqual([]);
  expect(((await staff.rpc("review_sent_at")).data as { creative_id: string }[]).map((r) => r.creative_id)).toContain(frank.creativeId);
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  expect((await anon.rpc("review_sent_at")).error).not.toBeNull();
  // Nor what a post has so far, or the comments still open.
  for (const fn of ["dashboard_post_content", "open_client_feedback"]) {
    expect((await theirs.rpc(fn)).data).toEqual([]);
    expect((await anon.rpc(fn)).error).not.toBeNull();
  }
  // Stars: the team's, and only one's own.
  expect((await theirs.from("starred_clients").insert({ user_id: clientId, client_id: frank.clientId })).error).not.toBeNull();
  expect((await staff.from("starred_clients").insert({ user_id: clientId, client_id: frank.clientId })).error).not.toBeNull();
  expect((await staff.from("starred_clients").insert({ user_id: staffId, client_id: frank.clientId })).error).toBeNull();
  expect((await theirs.from("starred_clients").select("client_id")).data).toEqual([]);
  expect((await admin.from("starred_clients").select("agency_id").eq("user_id", staffId)).data).toEqual([{ agency_id: frank.agencyId }]);
});

// Asked directly (29 Dec 2026): on a phone, one row that scrolls, not a grid.
test("on a phone My Posts' choices are one row, and the one picked is in view", async ({ page, frank }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/home`);
  const tray = page.getByRole("group", { name: "Which posts" });
  await expect(tray.getByRole("button")).toHaveText([/^Overdue/, /^Today/, /^7 Days/, /^Missed/], { timeout: 15_000 });
  const boxes = await tray.getByRole("button").evaluateAll((bs) => bs.map((b) => b.getBoundingClientRect().toJSON() as DOMRect));
  expect(new Set(boxes.map((b) => Math.round(b.top))).size).toBe(1);
  const places = await page.locator(".home-block", { hasText: "Clients & Projects" }).locator(".tray button").first().boundingBox();
  expect(boxes[0].height).toBeCloseTo(places!.height, 0);
  // Sort too, there and on a computer.
  const heights = () => page.locator(".home-block-h .tray").evaluateAll((ts) => [...new Set(ts.map((t) => Math.round(t.getBoundingClientRect().height)))]);
  expect(await heights()).toHaveLength(1);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect.poll(heights).toEqual([28]);
  await page.setViewportSize({ width: 360, height: 800 });
  await expect(tray.getByRole("button", { name: /^Missed/ })).not.toBeInViewport({ ratio: 0.99 });
  await page.locator(".home-stats .stat", { hasText: "Approved on Time" }).click();
  await expect(tray.getByRole("button", { name: /^Missed/ })).toBeInViewport({ ratio: 0.99 });
});
