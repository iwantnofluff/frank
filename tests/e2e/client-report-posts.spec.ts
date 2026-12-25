import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, type Frank } from "./fixtures";
import { logPostFigures } from "@/lib/instagram/post-figures";
import { encryptToken } from "@/lib/instagram/secrets";

// A client's Report, post by post (phase239, decided directly, 25 Dec
// 2026): each live post's figures, read from Instagram, against the
// client's average; Frank's analysis, kept only on Save. The team's only. Never a live AI answer here: the route is stubbed.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DAY = 86_400_000;
const from = (days: number) => new Date(Date.now() + days * DAY).toISOString();

async function live(frank: Frank, name: string, days: number, media: string) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data, error } = await admin
    .from("creatives")
    .insert({ project_id: frank.projectId, created_by: staffId, name, format: "ig_reel", formats: ["ig_reel"], stage: 6, scheduled_at: from(days), approved_at: from(days - 5) })
    .select("id")
    .single();
  expect(error).toBeNull();
  const saved = await admin
    .from("post_live_dates")
    .upsert({ creative_id: data!.id, live_at: from(days), scheduled_at: from(days), source: "instagram", instagram_media_id: `${media}-${data!.id}` })
    .select("creative_id");
  expect(saved.error).toBeNull();
  return { id: data!.id as string, media: `${media}-${data!.id}` };
}

test("likes and comments are read from Instagram, never typed in, each against the client's average", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const posts = [];
  for (const [name, days] of [["First Reel", -20], ["Second Reel", -16], ["Third Reel", -12], ["Rain or Shine", -4]] as const) posts.push(await live(frank, name, days, "m"));
  const { data: conn } = await admin
    .from("instagram_connections")
    .insert({ client_id: frank.clientId, ig_user_id: "17841400000000239", username: "e2e_posts", connected_by_name: "E2E Staff" })
    .select("id")
    .single();
  await admin.from("instagram_tokens").insert({ connection_id: conn!.id, token_encrypted: encryptToken("e2e-token"), expires_at: from(50) });
  const counts = [[10, 0], [20, 1], [30, 2], [17, 0]];
  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if (!String(input).startsWith("https://graph.instagram.com/")) return realFetch(input, init);
    expect(String(input)).toContain("like_count");
    return new Response(
      JSON.stringify({
        data: posts.map((p, i) => ({ id: p.media, media_type: "VIDEO", permalink: "https://www.instagram.com/reel/X/", timestamp: from(-4), like_count: counts[i][0], comments_count: counts[i][1] })),
      }),
    );
  }) as typeof fetch;
  try {
    expect(await logPostFigures(admin, frank.agencyId)).toEqual({ accounts: 1, posts: 4, failed: 0 });
  } finally {
    globalThis.fetch = realFetch;
  }

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  const card = page.getByRole("article", { name: "Rain or Shine" });
  const figure = (label: string) => card.locator(".rp-figs > div").filter({ has: page.getByText(label, { exact: true }) });
  await expect(figure("Likes").locator("dd")).toHaveText("17");
  await expect(figure("Likes").locator("small")).toHaveText("Average 20");
  // The first has nothing before it to be set against.
  await expect(page.getByRole("article", { name: "First Reel" }).locator(".rp-figs small")).toHaveCount(0);

  // Nothing here is typed in (decided directly, 25 Dec 2026); figures
  // Instagram comes to give show by themselves, and the rate with them.
  await expect(card.getByRole("button")).toHaveCount(1);
  await expect(card.getByRole("button", { name: "Draft with Frank" })).toBeVisible();
  await admin.from("post_live_dates").update({ figures: { likes: 17, comments: 0, reach: 360, saves: 1, shares: 0 } }).eq("creative_id", posts[3].id);
  await admin.from("post_live_dates").update({ figures: null, figures_at: null }).eq("creative_id", posts[0].id);
  await page.reload();
  await expect(figure("Engagement rate").locator("dd")).toHaveText("5.0%");
  await expect(page.getByRole("article", { name: "First Reel" })).toContainText("No figures from Instagram for this post yet.");

  if (process.env.SHOT_DIR) await page.locator(".rp-posts").screenshot({ path: `${process.env.SHOT_DIR}/posts.png` });
  // The best first.
  await page.getByLabel("Order", { exact: true }).selectOption("best");
  await expect(page.locator(".rp-post h3").first()).toHaveText("Third Reel");
});

test("Frank's analysis opens to be edited, is kept on Save, and is the team's only", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const { id } = await live(frank, "Rain or Shine", -4, "a");
  const asked: Record<string, unknown>[] = [];
  let refuse = true;
  // The page's own errors; a refused request isn't one.
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().startsWith("Failed to load resource")) errors.push(m.text());
  });
  await page.route("**/api/ai/client-report", async (r) => {
    asked.push(r.request().postDataJSON());
    if (refuse) return r.fulfill({ status: 502, json: { error: "Not in tests" } });
    await r.fulfill({ json: { text: "Steady hands (Ego Morphing): It spoke to people who know them.\nA quiet week: Fewer likes than usual." } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  const card = page.getByRole("article", { name: "Rain or Shine" });
  await card.getByRole("button", { name: "Draft with Frank" }).click();
  await expect(card.getByText("Not in tests")).toBeVisible();
  refuse = false;
  await card.getByRole("button", { name: "Draft with Frank" }).click();
  const box = card.getByLabel("Analysis of Rain or Shine", { exact: true });
  await expect(box).toHaveValue(/Steady hands/);
  expect(asked[1]).toMatchObject({ kind: "post", postId: id });
  // Not kept until it's saved.
  expect((await admin.from("post_results").select("analysis").eq("creative_id", id)).data).toEqual([]);
  await box.fill("Steady hands (Ego Morphing): It spoke to their regulars.");
  await card.getByRole("button", { name: "Save", exact: true }).click();
  await expect(card.locator(".rp-points li b")).toHaveText("Steady hands (Ego Morphing):");

  await page.reload();
  await expect(card.locator(".rp-points li")).toContainText("their regulars");
  expect(errors).toEqual([]);

  // A client: neither the rows nor the route.
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  expect((await c.from("post_results").select("analysis")).data).toEqual([]);
  expect((await c.from("post_results").upsert({ creative_id: id, analysis: "x" })).error).not.toBeNull();
  await page.context().clearCookies();
  await page.unroute("**/api/ai/client-report");
  await frank.loginAsClient(page);
  const res = await page.request.post(`${APP_URL}/api/ai/client-report`, { data: { kind: "post", postId: id } });
  expect(res.status()).toBe(403);
});
