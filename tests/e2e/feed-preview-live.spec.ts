import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// The Feed Preview (direct instruction): every planned tile has its date,
// artwork or not. A post at Live with its date ahead says Scheduled (direct
// instruction, 1 Dec 2026: "Live" misled); one due says Live without a
// connection. Once the client's Instagram is connected, a post Frank has
// found there gives way to the real one, and one due but not found stays,
// saying Not found on Instagram (phase185).
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const day = 86_400_000;

test("Feed Preview dates every tile, says Scheduled, Live or Not found on Instagram, and gives way to found posts once connected", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const dated = async (name: string, stage: number, offsetDays: number) => {
    const id = await frank.createCreativeAtStage(stage, name);
    const { error } = await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + offsetDays * day).toISOString() }).eq("id", id);
    if (error) throw error;
    return id;
  };
  const wentLive = await dated("Went Live Yesterday", 5, -1);
  const notOut = await dated("Due But Not Out", 5, -2);
  await dated("Approved For Next Week", 5, 7);
  // At Live (under a status like Scheduled) with its date still ahead: not
  // on Instagram yet (reported directly: it vanished once connected, then
  // that it read Live).
  await dated("Scheduled For Next Week", 6, 7);
  await dated("Still In Review", 3, 3);
  await dated("Late In Review", 3, -2);
  const found = async (id: string) => {
    // Over a hand-set one (moving a post to Live makes one), as the nightly
    // look does (lib/instagram/live-dates.ts).
    const { error } = await admin
      .from("post_live_dates")
      .upsert({ creative_id: id, live_at: new Date(Date.now() - day).toISOString(), source: "instagram", instagram_media_id: `m-${id}` }, { onConflict: "creative_id" });
    if (error) throw error;
  };

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  const tile = (name: string) => page.locator(".feedgrid-tile", { hasText: name });
  // No connection: a due post nobody moved to Live keeps its stage (reported
  // directly, 25 Dec 2026).
  await expect(tile("Went Live Yesterday").locator(".stagepill")).toContainText("Approved");
  await expect(tile("Scheduled For Next Week").locator(".stagepill")).toHaveText("Scheduled");
  await expect(tile("Approved For Next Week").locator(".stagepill")).toContainText("Approved");
  await expect(tile("Still In Review").locator(".pp-empty-date")).not.toBeEmpty();
  // Past its date and not live: the date in bold red (direct instruction).
  await expect(tile("Late In Review").locator(".pp-empty-date")).toHaveClass(/overdue/);
  await expect(tile("Still In Review").locator(".pp-empty-date")).not.toHaveClass(/overdue/);
  await expect(tile("Went Live Yesterday")).toHaveClass(/not-live/);

  // Connected: the client's feed answers with its real post.
  await page.route(`**/api/clients/${frank.clientId}/instagram*`, (r) =>
    r.fulfill({
      json: {
        status: "ok",
        feed: {
          profile: { username: "e2e", name: "E2E", pictureUrl: null, followers: 1, following: 1, posts: 1, bio: null, website: null },
          posts: [{ id: "p1", imageUrl: null, permalink: "https://instagram.com/p/x", caption: "The real one", kind: "IMAGE", reel: false, videoUrl: null, carousel: false, at: new Date(Date.now() - day).toISOString() }],
          next: null,
        },
      },
    }),
  );
  // Frank found one of the two due posts on Instagram.
  await found(wentLive);
  await page.reload();
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(tile("Approved For Next Week")).toBeVisible();
  await expect(tile("Scheduled For Next Week").locator(".stagepill")).toHaveText("Scheduled");
  await expect(tile("Scheduled For Next Week")).toHaveClass(/not-live/);
  // Found: the real post stands for it. Due and not found: it stays, saying so.
  await expect(tile("Went Live Yesterday")).toHaveCount(0);
  await expect(tile("Due But Not Out").locator(".stagepill")).toHaveText("Not found on Instagram");
  expect(notOut).toBeTruthy();

  // Looking at a post that has itself been found: its own tile goes too
  // (direct instruction: it showed beside the real one).
  await admin.from("creatives").update({ stage: 6, scheduled_at: new Date(Date.now() - day).toISOString() }).eq("id", frank.creativeId);
  await found(frank.creativeId);
  await page.reload();
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(tile("Approved For Next Week")).toBeVisible();
  await expect(tile("E2E Test Creative")).toHaveCount(0);
});

// A client sees the same, through post_live_sources (phase185), and a
// review link's Feed reads its sources from the server.
test("a client's Feed Preview and a review link's Feed label tiles the same way", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const dated = async (name: string, stage: number, offsetDays: number) => {
    const id = await frank.createCreativeAtStage(stage, name);
    await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + offsetDays * day).toISOString() }).eq("id", id);
    return id;
  };
  const wentLive = await dated("Went Live Yesterday", 6, -1);
  await dated("Scheduled For Next Week", 6, 7);
  await admin
    .from("post_live_dates")
    .upsert({ creative_id: wentLive, live_at: new Date(Date.now() - day).toISOString(), source: "instagram", instagram_media_id: `m-${wentLive}` }, { onConflict: "creative_id" });

  // A client, signed in: found is Live (no connection here), ahead Scheduled.
  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  const tile = (name: string) => page.locator(".feedgrid-tile", { hasText: name });
  await expect(tile("Went Live Yesterday").locator(".stagepill")).toHaveText("Live", { timeout: 20_000 });
  await expect(tile("Scheduled For Next Week").locator(".stagepill")).toHaveText("Scheduled");

  // The review link: its feed carries each post's source.
  const token = await frank.createSharedLink();
  const body = await (await page.request.post(`${APP_URL}/api/shared-review`, { data: { token } })).json();
  const entries = body.feed as { name?: string | null; id: string | null; live_source?: string | null; stage: number }[];
  expect(entries.some((e) => e.live_source === "instagram")).toBe(true);
  const guest = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await guest.goto(`${APP_URL}/review/${token}`);
  await guest.locator(".dk-bar").getByRole("button", { name: "Feed" }).click();
  await expect(guest.locator(".feedgrid .stagepill", { hasText: "Scheduled" }).first()).toBeVisible({ timeout: 20_000 });
  await expect(guest.locator(".feedgrid .stagepill", { hasText: /^Live$/ }).first()).toBeVisible();
});

// Reported directly, 25 Dec 2026: each post and its translation sat side by
// side and read as repeats.
test("a Feed holds one language at a time, on the post page and a review link", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  const make = async (name: string, language: string | null, days: number) => {
    const id = await frank.createCreativeAtStage(4, name);
    const { error } = await admin.from("creatives").update({ language, scheduled_at: new Date(Date.now() + days * day).toISOString() }).eq("id", id);
    if (error) throw error;
    return id;
  };
  const en = await make("Santa List", "English", 2);
  const it = await make("Lista di Babbo", "Italian", 2);
  await make("No Words", null, 3);
  await admin.from("creatives").update({ archived_at: new Date().toISOString() }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  const names = page.locator(".feedgrid-tile .pp-empty b");
  const note = page.locator(".fp-note", { hasText: "posts only" });
  await page.goto(`${APP_URL}/creatives/${en}`);
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(names).toHaveText(["No Words", "Santa List"], { timeout: 20_000 });
  await expect(note).toHaveText("Showing English posts only, like the one that’s open.");
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/feed.png` });
  await page.goto(`${APP_URL}/creatives/${it}`);
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(names).toHaveText(["No Words", "Lista di Babbo"], { timeout: 20_000 });

  const token = await frank.createSharedLink();
  const guest = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await guest.goto(`${APP_URL}/review/${token}`);
  const shared = guest.locator(".feedgrid .sharedfeed-planned .pp-art-title");
  for (const [open, there] of [["Santa List", "Santa List"], ["Lista di Babbo", "Lista di Babbo"]]) {
    await guest.locator(".dk-item", { hasText: open }).click();
    await guest.locator(".dk-bar").getByRole("button", { name: "Feed" }).click();
    await expect(shared).toHaveText(["No Words", there], { timeout: 20_000 });
  }
  if (process.env.SHOT_DIR) await guest.screenshot({ path: `${process.env.SHOT_DIR}/shared.png` });
});

test("the Feed Preview and a review link's Feed put the newest post first, as Instagram does (phase93)", async ({ page, frank }) => {
  const own = Date.parse((await admin.from("creatives").select("scheduled_at").eq("id", frank.creativeId).single()).data!.scheduled_at as string);
  // Made in this order (the planner's), dated out of it.
  for (const [name, days] of [["Plus Five", 5], ["Plus One", 1], ["Plus Nine", 9]] as const) {
    const id = await frank.createCreativeAtStage(4, name);
    const { error } = await admin.from("creatives").update({ scheduled_at: new Date(own + days * day).toISOString() }).eq("id", id);
    if (error) throw error;
  }
  const newestFirst = ["Plus Nine", "Plus Five", "Plus One", "E2E Test Creative"];

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Feed", exact: true }).click();
  await expect(page.locator(".feedgrid-tile .pp-empty b")).toHaveText(newestFirst);

  const token = await frank.createSharedLink();
  const body = await (await page.request.post(`${APP_URL}/api/shared-review`, { data: { token } })).json();
  const names = new Map((body.creatives as { id: string; name: string }[]).map((c) => [c.id, c.name]));
  expect((body.feed as { id: string | null }[]).map((e) => (e.id ? names.get(e.id) : null))).toEqual(newestFirst);
});
