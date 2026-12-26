import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";
import { forgetInstagramUser } from "@/lib/instagram/store";
import { lastMonth, monthLabel, periodOf, type Snapshot } from "@/lib/client-report";

// Generate Report (phase241, phase243; decided directly, 25 Dec 2026): a
// month's report once it's over, everything in it on one press, once, and
// kept as it was. Never a live AI answer here: the route is stood in for by
// a row saved the way it saves one, as the person.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const NOW = new Date();
const MONTH = lastMonth(NOW);
const LABEL = monthLabel(MONTH);
const PERIOD = periodOf(MONTH, NOW);
const on = (day: number) => new Date(PERIOD.since.getFullYear(), PERIOD.since.getMonth(), day, 12).toISOString();
const userId = async (email: string) => (await admin.from("users").select("id").eq("email", email).single()).data!.id as string;
const ask = (frank: Frank) => ({
  clientId: frank.clientId,
  projectId: frank.projectId,
  month: MONTH,
  since: PERIOD.since.toISOString(),
  until: PERIOD.until.toISOString(),
  prevSince: PERIOD.prevSince.toISOString(),
  tzOffset: NOW.getTimezoneOffset(),
});

async function signIn(email: string, password: string) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
  return c;
}

function rowFor(frank: Frank, [rain, shine]: string[], over: Record<string, unknown> = {}) {
  const post = (id: string, name: string, day: number, likes: number) => ({
    id, name, projectId: frank.projectId, format: "ig_reel", stage: 6, exception: null, approvedAt: on(1), scheduledAt: on(day), dueOn: null,
    liveAt: on(day), permalink: "https://www.instagram.com/p/KEPT/", read: { likes, comments: 0 }, readAt: NOW.toISOString(),
  });
  const snapshot: Snapshot = {
    now: NOW.toISOString(),
    since: PERIOD.since.toISOString(),
    until: PERIOD.until.toISOString(),
    prevSince: PERIOD.prevSince.toISOString(),
    projects: [{ id: frank.projectId, name: "E2E Test Project", type: "Social Media", delivery: "scheduled", archived: false }],
    posts: [post(rain, "Rain or Shine", 10, 17), post(shine, "Morning Shine", 12, 21)],
    followers: [{ on: on(2).slice(0, 10), followers: 4000 }, { on: on(20).slice(0, 10), followers: 4100 }],
    username: "e2e_kept",
    contract: null,
    captions: { [rain]: "The caption that day" },
  };
  return {
    client_id: frank.clientId, scope: frank.projectId, project_ids: [frank.projectId], project_name: "E2E Test Project", period: MONTH, period_label: LABEL,
    snapshot, insights: "First: What stood out.", recommendations: "More Reels: They did best.", analyses: { [rain]: "Regulars: 17 likes from them." },
    story: { summary: "November in short.\nIt went well.", delivered: "Calm: Rain or Shine carried it.", worked: "Morning Shine: The hour.", plan: [{ label: "Objective", value: "Own the rain" }], next: [{ label: "Objective", value: "Own the sun" }] }, ...over,
  };
}

async function seedPosts(frank: Frank): Promise<string[]> {
  await admin.from("projects").update({ type: "Social Media" }).eq("id", frank.projectId);
  const by = await userId(frank.staffEmail);
  const out: string[] = [];
  for (const [name, day, likes] of [["Rain or Shine", 10, 17], ["Morning Shine", 12, 21]] as const) {
    const { data, error } = await admin
      .from("creatives")
      .insert({ project_id: frank.projectId, created_by: by, name, format: "ig_reel", formats: ["ig_reel"], stage: 6, scheduled_at: on(day), approved_at: on(1) })
      .select("id")
      .single();
    expect(error).toBeNull();
    const id = data!.id as string;
    await admin.from("post_live_dates").upsert({ creative_id: id, live_at: on(day), scheduled_at: on(day), source: "instagram", instagram_media_id: `k-${id}`, figures: { likes, comments: 0 }, figures_at: NOW.toISOString() });
    out.push(id);
  }
  return out;
}

test("last month is generated once, all of it on one press, and stays as it was", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const posts = await seedPosts(frank);
  const [rain, shine] = posts;
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const asked: Record<string, unknown>[] = [];
  let refuse = true;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text());
  });
  await page.route("**/api/ai/client-report", async (r) => {
    const body = r.request().postDataJSON();
    asked.push(body);
    if (refuse) return r.fulfill({ status: 502, json: { error: "Not in tests" } });
    if (body.reportId) {
      const { data } = await staff.from("client_reports").update({ analyses: { [rain]: "Regulars: 17 likes from them.", [shine]: "Second go: It landed." } }).eq("id", body.reportId).select("id");
      expect(data).toHaveLength(1);
      return r.fulfill({ json: { id: body.reportId } });
    }
    const { data, error } = await staff.from("client_reports").insert(rowFor(frank, posts)).select("id").single();
    expect(error).toBeNull();
    await r.fulfill({ json: { id: data!.id } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  const card = page.locator(".rp-kept");
  const generate = page.getByRole("button", { name: "Generate Report" });
  await expect(card).toContainText(`${LABEL} report`);
  await expect(card).toContainText("the insights to raise, what to do next and an analysis of each of its 2 posts. It uses 3 AI requests, once");
  await expect(page.getByLabel("Period")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Insights", exact: true })).toHaveCount(0);
  expect(asked).toEqual([]);
  await generate.click();
  await expect(page.getByText("Not in tests")).toBeVisible();
  refuse = false;
  await generate.click();
  await expect(card).toContainText("by E2E Staff");
  expect(asked[1]).toMatchObject(ask(frank));
  const month = page.getByLabel("Month", { exact: true });
  await expect(month.locator("option:checked")).toHaveText(LABEL);
  const section = (title: string) => page.locator(".rp-sec").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(section("What We Recommend").locator("li")).toContainText("More Reels");
  const article = (name: string) => page.getByRole("article", { name });
  await expect(article("Rain or Shine").locator(".rp-points li")).toContainText("17 likes from them");

  // The two posts together, from the figures kept.
  const total = (label: string) => page.locator(".rp-results .stat").filter({ has: page.getByText(label, { exact: true }) });
  await expect(total("Engagement").locator(".n")).toHaveText("38");
  await expect(total("Engagement").locator(".an-hint")).toHaveText("Likes and comments on 2 posts");
  await expect(total("Average per post").locator(".n")).toHaveText("19");
  await expect(total("Views")).toHaveCount(0);

  // A document for the client: the month in short, its strategy, and what
  // worked, best first.
  await expect(section("Executive Summary").locator("p.rp-para")).toHaveCount(2);
  await expect(section("Our Strategy")).toContainText("Own the rain");
  await expect(section("Our Strategy")).toContainText("Rain or Shine carried it");
  await expect(section("What Worked").locator("tbody tr").first()).toContainText("Morning Shine");
  await expect(section("What Worked")).toContainText("The hour.");
  await expect(section("What’s Next")).toContainText("Own the sun");

  // Edited with a blank line between, and kept without.
  const summary = section("Executive Summary");
  await summary.getByRole("button", { name: "Edit: Summary" }).click();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/edit.png` });
  await expect(summary.getByLabel("Summary", { exact: true })).toHaveValue("November in short.\n\nIt went well.");
  await summary.getByLabel("Summary", { exact: true }).fill("November in short.\n\n\nIt went very well.\n");
  await summary.getByRole("button", { name: "Save", exact: true }).click();
  await expect(summary.locator("p.rp-para")).toHaveText(["November in short.", "It went very well."]);
  const { data: saved } = await admin.from("client_reports").select("story").eq("client_id", frank.clientId).single();
  expect((saved!.story as { summary: string }).summary).toBe("November in short.\nIt went very well.");

  // The chart, one figure at a time (direct instruction): followers a line,
  // the posts' figures a bar for each day something went out.
  const chart = section("Instagram Growth");
  const kpis = chart.getByRole("group", { name: "Show in the chart" });
  await expect(kpis.getByRole("button")).toHaveText(["Followers", "Engagement", "Likes", "Comments"]);
  await expect(chart).toContainText("+100 followers");
  await kpis.getByRole("button", { name: "Likes" }).click();
  await expect(kpis.getByRole("button", { name: "Likes" })).toHaveAttribute("aria-pressed", "true");
  await expect(chart).toContainText("38 likes on 2 posts");
  await expect(chart.locator(".rp-bar")).toHaveCount(2);
  await chart.locator(".rp-plot").focus();
  await expect(chart.locator(".rp-tip")).toContainText("Morning Shine");
  await chart.locator(".rp-plot").press("ArrowLeft");
  await expect(chart.locator(".rp-tip b")).toHaveText("17");
  if (process.env.SHOT_DIR) {
    await chart.screenshot({ path: `${process.env.SHOT_DIR}/chart.png` });
    await page.setViewportSize(PHONE_VIEWPORT);
    await page.waitForTimeout(800); // the side menu slides away
    await chart.screenshot({ path: `${process.env.SHOT_DIR}/chart-phone.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
  }

  // One Frank couldn't write: finished later, and only that.
  await expect(article("Morning Shine")).toContainText("Frank hasn't analysed this post.");
  await expect(card).toContainText("Finishing it uses 1 AI request.");
  await page.getByRole("button", { name: "Finish Report" }).click();
  await expect(article("Morning Shine").locator(".rp-points li")).toContainText("It landed");
  await expect(page.getByRole("button", { name: "Finish Report" })).toHaveCount(0);
  expect(Object.keys(asked[2]).sort()).toEqual(["clientId", "reportId"]);

  // The words can be changed; the figures and captions stay as they were.
  await section("Insights").getByRole("button", { name: "Edit: Insights" }).click();
  await section("Insights").getByLabel("Insights", { exact: true }).fill("Edited: By the team.");
  await section("Insights").getByRole("button", { name: "Save", exact: true }).click();
  await article("Rain or Shine").getByRole("button", { name: "Edit: Analysis of Rain or Shine" }).click();
  await article("Rain or Shine").getByLabel("Analysis of Rain or Shine", { exact: true }).fill("Edited too: Yes.");
  await article("Rain or Shine").getByRole("button", { name: "Save", exact: true }).click();
  await expect(article("Rain or Shine").locator(".rp-points li")).toHaveText("Edited too: Yes.");
  await admin.from("post_live_dates").update({ figures: { likes: 90, comments: 9 } }).eq("creative_id", rain);
  await page.reload();
  await expect(section("Insights").locator("li")).toHaveText("Edited: By the team.");
  await expect(article("Rain or Shine").locator(".rp-figs dd").first()).toHaveText("17");
  await expect(article("Rain or Shine")).toContainText("The caption that day");
  await expect(article("Morning Shine").locator(".rp-points li")).toContainText("It landed");

  // One column down the middle (direct instruction): every section as wide
  // as the next, the same gutter either side.
  const boxes = await page.locator(".report > .rp-head, .report > .rp-kept, .report > .rp-stats, .report > .rp-sec").evaluateAll((els) =>
    els.map((el) => { const b = el.getBoundingClientRect(); return `${Math.round(b.left)}-${Math.round(b.right)}`; }));
  expect(boxes.length).toBeGreaterThan(6);
  expect(new Set(boxes).size).toBe(1);
  await staff.from("client_reports").update({ recommendations: "" }).eq("client_id", frank.clientId);
  await page.reload();
  await expect(section("What We Recommend")).toContainText("Frank recommends once two");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/alone.png` });

  // This month again: last month is there to open, not to generate twice.
  await month.selectOption("");
  await expect(card).toContainText(`${LABEL} is ready`);
  // This month by its name (direct instruction).
  await expect(card).toContainText(`${NOW.toLocaleDateString("en-GB", { month: "long" })}’s report can be generated from 1 `);
  await expect(generate).toHaveCount(0);
  // Another project's, or all of them, is its own.
  await page.getByLabel("Project", { exact: true }).selectOption("all");
  await expect(generate).toBeVisible();
  await expect(month.locator("option")).toHaveCount(1);
  await page.getByLabel("Project", { exact: true }).selectOption(frank.projectId);
  await page.getByRole("button", { name: "Open Report" }).click();
  await expect(section("Insights").locator("li")).toHaveText("Edited: By the team.");
  expect(asked).toHaveLength(3);
  expect(errors).toEqual([]);

  await page.setViewportSize(PHONE_VIEWPORT);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("a report is only for those who see its projects, once a month, and only its words can change", async ({ page, frank }) => {
  test.setTimeout(60_000);
  const posts = await seedPosts(frank);
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const { data: kept, error } = await staff.from("client_reports").insert(rowFor(frank, posts)).select("id, created_by").single();
  expect(error).toBeNull();
  expect(kept!.created_by).toBe(await userId(frank.staffEmail));
  expect((await staff.from("client_reports").insert(rowFor(frank, posts))).error?.code).toBe("23505");
  expect((await staff.from("client_reports").update({ period_label: "x" }).eq("id", kept!.id)).error).not.toBeNull();
  expect((await staff.from("client_reports").delete().eq("id", kept!.id)).error).not.toBeNull();

  const sees = async (c: SupabaseClient) => ((await c.from("client_reports").select("id").eq("id", kept!.id)).data ?? []).length;
  // A User on the client but not on this project, then on it.
  const { data: m } = await admin.from("memberships").select("id, role").eq("agency_id", frank.agencyId).eq("user_id", await userId(frank.staffEmail)).single();
  await admin.from("memberships").update({ role: "user" }).eq("id", m!.id);
  await admin.from("staff_client_access").upsert({ membership_id: m!.id, client_id: frank.clientId, agency_id: frank.agencyId });
  await admin.from("project_access").delete().eq("membership_id", m!.id);
  expect((await staff.from("clients").select("id").eq("id", frank.clientId)).data).toHaveLength(1);
  expect(await sees(staff)).toBe(0);
  expect((await admin.from("project_access").insert({ membership_id: m!.id, project_id: frank.projectId })).error).toBeNull();
  expect(await sees(staff)).toBe(1);
  await admin.from("memberships").update({ role: m!.role }).eq("id", m!.id);

  // The client: not the rows, the page or the route.
  const client = await signIn(frank.clientEmail, frank.clientPassword);
  expect(await sees(client)).toBe(0);
  expect((await client.from("client_reports").insert(rowFor(frank, posts, { scope: "all" }))).error).not.toBeNull();
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report?saved=${kept!.id}`);
  await expect(page.getByText("Reports are your agency’s")).toBeVisible();
  const post = (data: Record<string, unknown>) => page.request.post(`${APP_URL}/api/ai/client-report`, { data });
  expect((await post(ask(frank))).status()).toBe(403);

  await page.context().clearCookies();
  await frank.loginAsStaff(page);
  // Generated already: that one, and nothing asked of Frank.
  expect(await (await post(ask(frank))).json()).toEqual({ id: kept!.id });
  // Not this month, one long gone, or another month's dates.
  const now = periodOf(`m:${NOW.getFullYear()}-${String(NOW.getMonth() + 1).padStart(2, "0")}`, NOW);
  const dates = (p: typeof now) => ({ since: p.since.toISOString(), until: p.until.toISOString(), prevSince: p.prevSince.toISOString() });
  const id = (d: Date) => `m:${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  const older = periodOf(id(PERIOD.prevSince), NOW);
  for (const bad of [{ month: id(NOW), ...dates(now) }, { month: id(older.since), ...dates(older) }, { ...dates(older) }, { month: "30" }]) {
    const res = await post({ ...ask(frank), projectId: null, ...bad });
    expect(res.status()).toBe(400);
  }
  // More than the workspace has left: refused before it's begun.
  const cap = (await admin.from("agencies").select("ai_monthly_request_cap").eq("id", frank.agencyId).single()).data!.ai_monthly_request_cap as number;
  const by = await userId(frank.staffEmail);
  const used = await admin.from("ai_usage_events").insert(Array.from({ length: cap - 2 }, () => ({ agency_id: frank.agencyId, user_id: by, model: "claude-sonnet-5-6", task: "proofread" })));
  expect(used.error).toBeNull();
  const short = await post({ ...ask(frank), projectId: null });
  expect(short.status()).toBe(429);
  expect((await short.json()).error).toContain("needs 3 AI requests and this workspace has 2 left");
  // Nothing delivered: nothing to write.
  await admin.from("creatives").update({ archived_at: NOW.toISOString() }).eq("project_id", frank.projectId);
  const none = await post({ ...ask(frank), projectId: null });
  expect(none.status()).toBe(400);
  expect((await none.json()).error).toContain(`Nothing was delivered in ${LABEL}`);
  const { data: asked } = await admin.from("ai_usage_events").select("id").eq("agency_id", frank.agencyId).neq("task", "proofread");
  expect(asked).toEqual([]);
});

test("when Instagram's data has to go, it goes from kept reports too", async ({ frank }) => {
  const posts = await seedPosts(frank);
  const ig = `1784${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await admin.from("instagram_connections").insert({ client_id: frank.clientId, ig_user_id: ig, username: "e2e_kept", connected_by_name: "E2E Staff" });
  const { data: kept } = await admin.from("client_reports").insert(rowFor(frank, posts)).select("id").single();
  expect(await forgetInstagramUser(admin, ig)).toBe(1);
  const { data } = await admin.from("client_reports").select("snapshot, insights, recommendations, analyses, story").eq("id", kept!.id).single();
  const s = data!.snapshot as Snapshot;
  expect([data!.insights, data!.recommendations, data!.analyses, s.username, s.followers, s.posts[0].read, s.posts[0].permalink]).toEqual(["", "", {}, null, [], {}, null]);
  // The strategy is the agency's own.
  expect(data!.story).toEqual({ plan: [{ label: "Objective", value: "Own the rain" }], next: [{ label: "Objective", value: "Own the sun" }] });
  expect(s.posts[0].name).toBe("Rain or Shine");
});

test("Download PDF prints the report alone, all of it, with nothing to press", async ({ page, frank }) => {
  const posts = await seedPosts(frank);
  const row = rowFor(frank, posts);
  // More posts than the page shows at first.
  const more = Array.from({ length: 6 }, (_, i) => ({ ...row.snapshot.posts[0], id: `00000000-0000-4000-8000-00000000000${i}`, name: `Extra ${i}` }));
  row.snapshot.posts.push(...more);
  const { data: kept, error } = await admin.from("client_reports").insert({ ...row, analyses: {} }).select("id").single();
  expect(error).toBeNull();
  // The agency's logo and the client's, from this browser's own copies.
  const by = await userId(frank.staffEmail);
  const logos: string[] = [];
  for (const n of ["agency", "client"]) {
    const { data, error: e } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: `${frank.agencyId}/${n}.png`, filename: `${n}.png`, mime_type: "image/png", bytes: 1, created_by: by }).select("id").single();
    expect(e).toBeNull();
    logos.push(data!.id as string);
  }
  expect((await admin.from("agency_settings").upsert({ agency_id: frank.agencyId, logo_asset_id: logos[0] }, { onConflict: "agency_id" })).error).toBeNull();
  expect((await admin.from("clients").update({ logo_asset_id: logos[1] }).eq("id", frank.clientId)).error).toBeNull();
  const square = (c: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="320" height="320" fill="${c}"/></svg>`)}`;
  await page.addInitScript((copies) => localStorage.setItem("frank:picture-copies", copies), JSON.stringify({ [logos[0]]: square("black"), [logos[1]]: square("green") }));
  await page.addInitScript(() => {
    window.print = () => { (window as unknown as { printed: string }).printed = document.title; };
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report?saved=${kept!.id}`);
  await expect(page.locator(".rp-post")).toHaveCount(5);
  await expect(page.locator(".rp-cover")).toBeHidden();
  await page.getByRole("button", { name: "Engagement", exact: true }).click();
  await page.getByRole("button", { name: "Download PDF" }).click();
  // The file's name.
  await expect.poll(() => page.evaluate(() => (window as unknown as { printed?: string }).printed)).toBe(`E2E Test Client ${LABEL} Report`);
  await expect(page.locator(".rp-post")).toHaveCount(8);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".rp-cover")).toContainText(`${LABEL} Report`);
  await expect(page.locator(".rp-cover")).toContainText("E2E Test Project");
  await expect(page.locator(".rp-cover-logo img:visible")).toHaveCount(2);
  if (process.env.SHOT_DIR) await page.pdf({ path: `${process.env.SHOT_DIR}/report.pdf`, preferCSSPageSize: true, printBackground: true });
  expect(await page.locator("button:visible, select:visible, nav:visible").count()).toBe(0);
  await expect(page.getByText("Frank hasn't analysed this post.").first()).toBeHidden();
  await expect(page.getByRole("heading", { name: "What We Delivered" })).toBeVisible();
  // Nothing planned, but next month's aims are there; nothing waiting at all.
  await expect(page.getByText("Own the sun")).toBeVisible();
  await expect(page.getByText("Nothing was planned.")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Waiting for Approval" })).toBeHidden();
  // Done: the page is as it was.
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(page.locator(".rp-post")).toHaveCount(5);
  await expect(page.getByRole("button", { name: "Download PDF" })).toBeEnabled();
});
