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
// Minutes into this month, whatever today is, or days before it.
const START = new Date(new Date().getFullYear(), new Date().getMonth(), 1).getTime();
const into = (n: number) => new Date(START + (n > 0 ? n * 60_000 : n * DAY)).toISOString();

async function live(frank: Frank, name: string, n: number, media: string) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data, error } = await admin
    .from("creatives")
    .insert({ project_id: frank.projectId, created_by: staffId, name, format: "ig_reel", formats: ["ig_reel"], stage: 6, scheduled_at: into(n), approved_at: into(-30) })
    .select("id")
    .single();
  expect(error).toBeNull();
  const saved = await admin
    .from("post_live_dates")
    .upsert({ creative_id: data!.id, live_at: into(n), scheduled_at: into(n), source: "instagram", instagram_media_id: `${media}-${data!.id}` })
    .select("creative_id");
  expect(saved.error).toBeNull();
  return { id: data!.id as string, media: `${media}-${data!.id}` };
}

test("likes and comments are read from Instagram, never typed in, each against the client's average", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const posts = [];
  for (const [name, n] of [["First Reel", 1], ["Second Reel", 2], ["Third Reel", 3], ["Rain or Shine", 4]] as const) posts.push(await live(frank, name, n, "m"));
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
  await expect(card.getByRole("button")).toHaveCount(0);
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
