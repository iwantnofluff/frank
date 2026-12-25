import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, PHONE_VIEWPORT, type Frank } from "./fixtures";
import { forgetInstagramUser } from "@/lib/instagram/store";
import type { Snapshot } from "@/lib/client-report";

// Generate Report and the ones kept (phase241, decided directly, 25 Dec
// 2026): Frank writes only when asked, and every report generated stays
// open to the team as it was. Never a live AI answer here: the route is
// stood in for by a row saved the way it saves one, as the person.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DAY = 86_400_000;
const from = (days: number) => new Date(Date.now() + days * DAY).toISOString();
const userId = async (email: string) => (await admin.from("users").select("id").eq("email", email).single()).data!.id as string;

async function signIn(email: string, password: string) {
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  expect((await c.auth.signInWithPassword({ email, password })).error).toBeNull();
  return c;
}

function rowFor(frank: Frank, postId: string, insights: string) {
  const snapshot: Snapshot = {
    now: from(0),
    since: from(-30),
    until: from(0),
    prevSince: from(-60),
    projects: [{ id: frank.projectId, name: "E2E Test Project", type: "Social Media", delivery: "scheduled", archived: false }],
    posts: [
      {
        id: postId, name: "Rain or Shine", projectId: frank.projectId, format: "ig_reel", stage: 6, exception: null, approvedAt: from(-9), scheduledAt: from(-4), dueOn: null,
        liveAt: from(-4), permalink: "https://www.instagram.com/p/KEPT/", read: { likes: 17, comments: 0 }, readAt: from(0), typed: { reach: 360 }, analysis: "Regulars: 17 likes from them.",
      },
    ],
    followers: [{ on: from(-20).slice(0, 10), followers: 4000 }, { on: from(-1).slice(0, 10), followers: 4100 }],
    username: "e2e_kept",
    contract: null,
    captions: { [postId]: "The caption that day" },
  };
  return {
    client_id: frank.clientId, scope: frank.projectId, project_ids: [frank.projectId], project_name: "E2E Test Project", period: "30", period_label: "25 Nov to 25 Dec 2026",
    snapshot, insights, recommendations: "More Reels: They did best.",
  };
}

async function seedPost(frank: Frank) {
  await admin.from("projects").update({ type: "Social Media" }).eq("id", frank.projectId);
  const { data, error } = await admin
    .from("creatives")
    .insert({ project_id: frank.projectId, created_by: await userId(frank.staffEmail), name: "Rain or Shine", format: "ig_reel", formats: ["ig_reel"], stage: 6, scheduled_at: from(-4), approved_at: from(-9) })
    .select("id")
    .single();
  expect(error).toBeNull();
  await admin.from("post_live_dates").upsert({ creative_id: data!.id, live_at: from(-4), scheduled_at: from(-4), source: "instagram", instagram_media_id: `k-${data!.id}`, figures: { likes: 17, comments: 0 }, figures_at: from(0) });
  return data!.id as string;
}

test("nothing's asked of Frank until Generate Report, and each one stays as it was beside the next", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const postId = await seedPost(frank);
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const asked: Record<string, unknown>[] = [];
  let refuse = true;
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text());
  });
  await page.route("**/api/ai/client-report", async (r) => {
    asked.push(r.request().postDataJSON());
    if (refuse) return r.fulfill({ status: 502, json: { error: "Not in tests" } });
    const { data, error } = await staff.from("client_reports").insert(rowFor(frank, postId, `Number ${asked.length}: What stood out.`)).select("id").single();
    expect(error).toBeNull();
    await r.fulfill({ json: { id: data!.id } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  const generate = page.getByRole("button", { name: "Generate Report" });
  await expect(generate).toBeEnabled();
  await expect(page.locator(".rp-genhint")).toContainText("It uses 1 AI request; this page uses none.");
  await expect(page.getByRole("button", { name: /Saved Reports/ })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Insights", exact: true })).toHaveCount(0);
  expect(asked).toEqual([]);

  await generate.click();
  await expect(page.getByText("Not in tests")).toBeVisible();
  refuse = false;
  await generate.click();
  await expect(page.locator(".rp-kept")).toContainText("25 Nov to 25 Dec 2026");
  await expect(page.locator(".rp-kept")).toContainText("by E2E Staff");
  expect(asked[1]).toMatchObject({ kind: "generate", clientId: frank.clientId, projectId: frank.projectId, period: "30" });
  const section = (title: string) => page.locator(".rp-sec").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
  await expect(section("Insights").locator("li")).toHaveText("Number 2: What stood out.");
  await expect(section("What We Recommend").locator("li")).toContainText("More Reels");

  // The words can be changed; the figures stay as they were, whatever the
  // post has now.
  await section("Insights").getByRole("button", { name: "Edit: Insights" }).click();
  await section("Insights").getByLabel("Insights", { exact: true }).fill("Edited: By the team.");
  await section("Insights").getByRole("button", { name: "Save", exact: true }).click();
  await expect(section("Insights").locator("li")).toHaveText("Edited: By the team.");
  await admin.from("post_live_dates").update({ figures: { likes: 90, comments: 9 } }).eq("creative_id", postId);
  await page.reload();
  await expect(section("Insights").locator("li")).toHaveText("Edited: By the team.");
  const card = page.getByRole("article", { name: "Rain or Shine" });
  await expect(card.locator(".rp-figs dd").first()).toHaveText("17");
  await expect(card).toContainText("The caption that day");
  await expect(card.locator(".rp-points li")).toContainText("17 likes from them");
  await expect(card.getByRole("button")).toHaveCount(0);

  // Again: another, and the first still there.
  await page.getByRole("link", { name: "Back to Today’s Report" }).click();
  await expect(card.locator(".rp-figs dd").first()).toHaveText("90");
  await expect(page.locator(".rp-genhint")).toContainText("Last generated for this on");
  await generate.click();
  await expect(section("Insights").locator("li")).toHaveText("Number 3: What stood out.");
  await page.getByRole("link", { name: "Back to Today’s Report" }).click();
  await page.getByRole("button", { name: "Saved Reports (2)" }).click();
  const list = page.getByRole("dialog", { name: "Saved Reports" });
  await expect(list.locator("li")).toHaveCount(2);
  await list.getByRole("link").last().click();
  await expect(section("Insights").locator("li")).toHaveText("Edited: By the team.");
  expect(asked).toHaveLength(3);
  expect(errors).toEqual([]);

  await page.setViewportSize(PHONE_VIEWPORT);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("a kept report is only for those who see its projects, and only its words can change", async ({ page, frank }) => {
  test.setTimeout(60_000);
  const postId = await seedPost(frank);
  const staff = await signIn(frank.staffEmail, frank.staffPassword);
  const { data: kept, error } = await staff.from("client_reports").insert(rowFor(frank, postId, "One: Point.")).select("id, created_by").single();
  expect(error).toBeNull();
  expect(kept!.created_by).toBe(await userId(frank.staffEmail));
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
  expect((await client.from("client_reports").insert(rowFor(frank, postId, "x"))).error).not.toBeNull();
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report?saved=${kept!.id}`);
  await expect(page.getByText("Reports are your agency’s")).toBeVisible();
  const ask = { kind: "generate", clientId: frank.clientId, projectId: frank.projectId, period: "30", since: from(-30), until: from(0), prevSince: from(-60) };
  expect((await page.request.post(`${APP_URL}/api/ai/client-report`, { data: ask })).status()).toBe(403);

  // Refused before anything's asked of Frank: no period, or nothing in it.
  await page.context().clearCookies();
  await frank.loginAsStaff(page);
  expect((await page.request.post(`${APP_URL}/api/ai/client-report`, { data: { ...ask, period: "7" } })).status()).toBe(400);
  await admin.from("creatives").update({ archived_at: from(0) }).eq("project_id", frank.projectId);
  const none = await page.request.post(`${APP_URL}/api/ai/client-report`, { data: ask });
  expect(none.status()).toBe(400);
  expect((await none.json()).error).toContain("nothing delivered or waiting");
  expect((await admin.from("ai_usage_events").select("id").eq("agency_id", frank.agencyId)).data).toEqual([]);
});

test("when Instagram's data has to go, it goes from kept reports too", async ({ frank }) => {
  const postId = await seedPost(frank);
  await admin.from("post_results").upsert({ creative_id: postId, analysis: "Regulars: 17 likes." });
  const ig = `1784${Date.now()}${Math.floor(Math.random() * 1000)}`;
  await admin.from("instagram_connections").insert({ client_id: frank.clientId, ig_user_id: ig, username: "e2e_kept", connected_by_name: "E2E Staff" });
  const { data: kept } = await admin.from("client_reports").insert(rowFor(frank, postId, "Likes: 17.")).select("id").single();
  expect(await forgetInstagramUser(admin, ig)).toBe(1);
  const { data } = await admin.from("client_reports").select("snapshot, insights, recommendations").eq("id", kept!.id).single();
  const s = data!.snapshot as Snapshot;
  expect([data!.insights, data!.recommendations, s.username, s.followers, s.posts[0].read, s.posts[0].permalink]).toEqual(["", "", null, [], {}, null]);
  expect(s.posts[0].typed).toEqual({ reach: 360 });
  expect((await admin.from("post_results").select("analysis").eq("creative_id", postId).single()).data!.analysis).toBe("");
});
