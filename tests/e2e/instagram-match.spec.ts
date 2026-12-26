import { createServer, type Server } from "node:http";
import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, PHONE_VIEWPORT } from "./fixtures";
import { encryptToken } from "@/lib/instagram/secrets";

// A post Frank couldn't find on Instagram, its caption edited while
// posting, matched by hand from the Report (decided directly, 26 Dec 2026):
// its figures come in at once. Against a stand-in Instagram on port 3198.
test.skip(!process.env.E2E_INSTAGRAM_PORT, "Needs the local run's stand-in Instagram (npm run test:local).");
test.describe.configure({ mode: "serial" });

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const DAY = 86_400_000;
// Into this month and last, whatever today is.
const now = new Date();
const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 1).getTime();
const PIXEL = "data:image/gif;base64,R0lGODlhAQABAIAAAAUEBAAAACwAAAAAAQABAAACAkQBADs=";
const own = `${Date.now()}`;
const media = [
  { id: `${own}1`, caption: "Words changed while posting", media_type: "VIDEO", media_product_type: "REELS", thumbnail_url: PIXEL, permalink: `https://www.instagram.com/reel/A${own}/`, timestamp: new Date(start + 60_000).toISOString(), like_count: 31, comments_count: 4 },
  { id: `${own}2`, caption: "Last month's", media_type: "IMAGE", media_product_type: "FEED", media_url: PIXEL, permalink: `https://www.instagram.com/p/B${own}/`, timestamp: new Date(start - 10 * DAY).toISOString(), like_count: 20, comments_count: 2 },
  { id: `${own}3`, caption: "An old one", media_type: "IMAGE", media_product_type: "FEED", media_url: PIXEL, permalink: `https://www.instagram.com/p/C${own}/`, timestamp: new Date(start - 40 * DAY).toISOString(), like_count: 5, comments_count: 0 },
];
let instagram: Server;
test.beforeAll(async () => {
  instagram = createServer((req, res) => {
    const path = new URL(req.url!, "http://x").pathname;
    res.setHeader("Content-Type", "application/json");
    const one = media.find((m) => path === `/${m.id}`);
    if (path === "/me") res.end(JSON.stringify({ user_id: "17841400000000247", username: "e2e_match", followers_count: 10, media_count: 3 }));
    else if (path === "/me/media") res.end(JSON.stringify({ data: media }));
    else if (one) res.end(JSON.stringify(one));
    else {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: { message: "Unsupported get request", code: 100 } }));
    }
  });
  await new Promise<void>((resolve, reject) => instagram.once("error", reject).listen(Number(process.env.E2E_INSTAGRAM_PORT), () => resolve()));
});
test.afterAll(() => new Promise((r) => instagram.close(r)));

test("a post Frank couldn't find is matched by hand, and its figures come in", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: conn } = await admin
    .from("instagram_connections")
    .insert({ client_id: frank.clientId, ig_user_id: "17841400000000247", username: "e2e_match", connected_by_name: "E2E Staff" })
    .select("id")
    .single();
  await admin.from("instagram_tokens").insert({ connection_id: conn!.id, token_encrypted: encryptToken("e2e-token"), expires_at: new Date(Date.now() + 50 * DAY).toISOString() });
  const add = async (name: string, formats: string[], at: number) => {
    const { data, error } = await admin
      .from("creatives")
      .insert({ project_id: frank.projectId, created_by: staffId, name, format: formats[0], formats, stage: 6, scheduled_at: new Date(at).toISOString(), approved_at: new Date(at - DAY).toISOString() })
      .select("id")
      .single();
    expect(error).toBeNull();
    return data!.id as string;
  };
  // LinkedIn first, Instagram too: still one to find there.
  const edited = await add("Edited While Posting", ["li_video", "ig_reel"], start);
  await add("On LinkedIn Alone", ["li_doc"], start);
  const before = await add("Found Last Month", ["ig_feed"], start - 10 * DAY);
  await add("Missed Last Month", ["ig_feed"], start - 9 * DAY);
  await admin.from("post_live_dates").upsert({ creative_id: before, live_at: media[1].timestamp, scheduled_at: media[1].timestamp, source: "instagram", instagram_media_id: media[1].id, permalink: media[1].permalink, figures: { likes: 20, comments: 2 }, figures_at: new Date().toISOString() });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}/report`);
  const card = page.getByRole("article", { name: "Edited While Posting" });
  await expect(card).toContainText("Frank couldn’t find this post on Instagram");
  const linkedin = page.getByRole("article", { name: "On LinkedIn Alone" });
  await expect(linkedin).toContainText("Not an Instagram post");
  await expect(linkedin.getByRole("button")).toHaveCount(0);

  await card.getByRole("button", { name: "Find on Instagram" }).click();
  const win = page.getByRole("dialog", { name: "Find on Instagram" });
  const rows = win.locator(".igpick button");
  // The nearest to its date first; one another post has can't be picked.
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("Words changed while posting");
  await expect(rows.nth(1)).toBeDisabled();
  await expect(rows.nth(1)).toContainText("Matched to Found Last Month");
  await expect(win.getByRole("button", { name: "Match Post" })).toBeDisabled();
  await rows.first().click();
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${process.env.SHOT_DIR}/pick.png` });
  }
  await win.getByRole("button", { name: "Match Post" }).click();
  await expect(win).toBeHidden();
  const figure = (label: string) => card.locator(".rp-figs > div").filter({ has: page.getByText(label, { exact: true }) }).locator("dd");
  await expect(figure("Likes")).toHaveText("31");
  await expect(figure("Comments")).toHaveText("4");
  const saved = (await admin.from("post_live_dates").select("source, instagram_media_id, live_at").eq("creative_id", edited).single()).data!;
  expect([saved.source, saved.instagram_media_id, Date.parse(saved.live_at)]).toEqual(["instagram", media[0].id, Date.parse(media[0].timestamp)]);

  // Month by Month: the engagement and what it's made of, and how many
  // posts it's from where some have none (direct instruction).
  const table = page.locator(".rp-sec").filter({ has: page.getByRole("heading", { name: "Month by Month" }) });
  await expect(table.locator("thead th")).toHaveText(["Month", "Posts", "Likes", "Comments", "Total engagement", "Average per post", "Best post"]);
  await expect(table.locator("tbody tr").first().locator("td")).toHaveText(["2", "20", "2", "22", "22", "Found Last Month (22)"]);
  await expect(table.locator("tbody tr").first()).toContainText("Figures from 1 of 2 posts");
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(500);
    await table.screenshot({ path: `${process.env.SHOT_DIR}/months.png` });
    await card.screenshot({ path: `${process.env.SHOT_DIR}/card.png` });
  }

  // What the page wouldn't ask for: another account's post, or one taken.
  const ask = (p: typeof page, body: object) => p.request.post(`${APP_URL}/api/creatives/instagram-match`, { data: body });
  expect((await ask(page, { creativeId: edited, mediaId: "999" })).status()).toBe(502);
  expect((await ask(page, { creativeId: edited, mediaId: media[1].id })).status()).toBe(409);
  expect((await ask(page, { creativeId: edited })).status()).toBe(400);
  const ctx = await browser.newContext();
  try {
    const client = await ctx.newPage();
    // Signed out: sent to sign in.
    const out = await client.request.post(`${APP_URL}/api/creatives/instagram-match`, { data: { creativeId: edited, mediaId: media[2].id }, maxRedirects: 0 });
    expect(out.headers().location).toContain("/login");
    await frank.loginAsClient(client);
    expect((await ask(client, { creativeId: edited, mediaId: media[2].id })).status()).toBe(403);
  } finally {
    await ctx.close();
  }
  expect((await admin.from("post_live_dates").select("instagram_media_id").eq("creative_id", edited).single()).data!.instagram_media_id).toBe(media[0].id);

  // The wrong one: taken back, and it's as it was. On a phone, too.
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.waitForTimeout(800);
  await card.getByRole("button", { name: "Change" }).click();
  await expect(rows.first()).toContainText("Matched now");
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${process.env.SHOT_DIR}/pick-phone.png` });
  }
  // No button's words are cut short.
  expect(await win.locator(".modal-f button").evaluateAll((all) => all.filter((b) => b.scrollWidth > b.clientWidth).length)).toBe(0);
  await win.getByRole("button", { name: "Unmatch" }).click();
  await expect(card.getByRole("button", { name: "Find on Instagram" })).toBeVisible();
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(500);
    await card.screenshot({ path: `${process.env.SHOT_DIR}/card-phone.png` });
  }
  const undone = (await admin.from("post_live_dates").select("source, instagram_media_id, permalink, figures").eq("creative_id", edited).single()).data;
  expect(undone).toEqual({ source: "manual", instagram_media_id: null, permalink: null, figures: null });
});
