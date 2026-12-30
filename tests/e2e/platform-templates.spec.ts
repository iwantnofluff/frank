import { createClient } from "@supabase/supabase-js";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { test, expect, APP_URL } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A post as its platform shows it (decided directly): Instagram as before,
// a Meta ad marked Ad (as Instagram marks one now) with its call to action, Facebook and LinkedIn as
// theirs. A post with several formats picks which to show it as, on the
// post page and on the review link.
test("a post is drawn as its platform shows it, and several formats can each be shown", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("creatives").update({ format: "ig_feed", formats: ["ig_feed", "meta_feed", "fb_feed", "li_sponsored"] }).eq("id", frank.creativeId);
  await admin.from("copy_versions").insert({
    creative_id: frank.creativeId,
    version_no: 1,
    source: "in_app_edit",
    created_by: staffId,
    fields: {
      caption: "Trials open this Saturday.",
      primary: "Book a slot before Friday.",
      headline: "U-14 trials, this Saturday",
      cta: "Book now",
    },
  });

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const post = page.locator(".pf-scroll [data-platform]");
  await expect(post).toHaveAttribute("data-platform", "instagram", { timeout: 20_000 });
  await expect(post.locator(".ig-cap")).toContainText("Trials open this Saturday.");
  // More than three formats: a list to pick from.
  const sw = page.getByLabel("Show the post as");
  await expect(sw).toHaveValue("ig_feed");

  await sw.selectOption({ label: "Meta Feed Ad" });
  await expect(post).toHaveAttribute("data-platform", "instagram");
  await expect(post.locator(".ig-h .loc")).toHaveText("Ad");
  // No Repost on an ad, as Instagram has none (direct instruction, 13 Dec 2026).
  await expect(post.locator(".ig-acts > svg")).toHaveCount(4);
  await expect(post.locator(".pp-ctabar")).toContainText("U-14 trials, this Saturday");
  await expect(post.locator(".pp-ctabar")).toContainText("Book now");
  await expect(post.locator(".ig-cap")).toContainText("Book a slot before Friday.");

  await sw.selectOption({ label: "Facebook Post" });
  await expect(post).toHaveAttribute("data-platform", "facebook");
  await expect(post.locator(".pp-text")).toContainText("Trials open this Saturday.");
  await expect(post.locator(".pp-acts")).toContainText("Share");

  await sw.selectOption({ label: "LinkedIn Sponsored Content" });
  await expect(post).toHaveAttribute("data-platform", "linkedin");
  await expect(post.locator(".ig-h")).toContainText("Promoted");
  await expect(post.locator(".pp-text")).toContainText("Book a slot before Friday.");
  await expect(post.locator(".pp-acts")).toContainText("Repost");

  // The review link, with two formats: each a button.
  await admin.from("creatives").update({ format: "ig_feed", formats: ["ig_feed", "fb_feed"] }).eq("id", frank.creativeId);
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  const shared = page.locator(".dk-card [data-platform]");
  await expect(shared).toHaveAttribute("data-platform", "instagram", { timeout: 20_000 });
  const buttons = page.locator(".dk-fmt");
  await expect(buttons.getByRole("button", { name: "Instagram Post" })).toHaveAttribute("aria-pressed", "true");
  await buttons.getByRole("button", { name: "Facebook Post" }).click();
  await expect(shared).toHaveAttribute("data-platform", "facebook");
  await expect(shared.locator(".pp-text")).toContainText("Trials open this Saturday.");
});

// YouTube, Pinterest, WhatsApp, SMS, Push and Google ads, each as its own
// platform shows it; the text-only ones show no artwork.
test("YouTube, Pinterest, messages and Google ads each have their own look", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const formats = ["yt_video", "g_video_landscape", "pin_product_static", "wa_broadcast", "sms", "push", "g_rsa", "g_static_landscape", "g_leaderboard", "g_wide_skyscraper"];
  await admin.from("creatives").update({ format: formats[0], formats }).eq("id", frank.creativeId);
  await admin.from("copy_versions").insert({
    creative_id: frank.creativeId,
    version_no: 1,
    source: "in_app_edit",
    created_by: staffId,
    fields: {
      title: "What to expect at trials",
      description: "Timings, kit and what the coaches look for.",
      headline: "Trials this Saturday\nBook a free slot",
      cta: "Book now",
      body: "Reply YES to hold a slot.",
    },
  });
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const post = page.locator(".pf-scroll [data-platform]");
  await expect(post).toHaveAttribute("data-platform", "youtube", { timeout: 20_000 });
  await expect(post.locator(".yt-title")).toHaveText("What to expect at trials");
  await expect(post.locator(".yt-desc")).toHaveText("Timings, kit and what the coaches look for.");
  const sw = page.getByLabel("Show the post as");

  const looks: [string, string, string, string][] = [
    ["g_video_landscape", "youtube", ".pp-ctabar", "Trials this Saturday"],
    ["pin_product_static", "pinterest", ".pin-text", "What to expect at trials"],
    ["wa_broadcast", "whatsapp", ".wa-text", "Reply YES to hold a slot."],
    ["sms", "sms", ".sms-bubble", "Reply YES to hold a slot."],
    ["push", "push", ".push-card", "What to expect at trials"],
    ["g_rsa", "google", ".gs-head", "Trials this Saturday | Book a free slot"],
    ["g_static_landscape", "web", ".webad-native", "Trials this Saturday"],
  ];
  for (const [format, platform, part, words] of looks) {
    await sw.selectOption(format);
    await expect(post).toHaveAttribute("data-platform", platform);
    await expect(post.locator(part)).toContainText(words);
  }
  // A video ad's bar before a YouTube video shows only the first headline.
  await sw.selectOption("g_video_landscape");
  await expect(post.locator(".pp-ctabar")).not.toContainText("Book a free slot");
  // A banner is the artwork alone on the page, no wider than it runs
  // (160px for a Wide Skyscraper).
  await sw.selectOption("g_leaderboard");
  await expect(post).toHaveAttribute("data-platform", "web");
  await expect(post.locator(".webad-native")).toHaveCount(0);
  await sw.selectOption("g_wide_skyscraper");
  await expect(post.locator(".ig-media")).toHaveCSS("max-width", "160px");
  // The text-only formats have no artwork.
  for (const format of ["sms", "push", "g_rsa"]) {
    await sw.selectOption(format);
    await expect(post.locator(".ig-media")).toHaveCount(0);
  }
});

// Work that isn't a phone's or a web page's has no template (direct
// instruction, 30 Dec 2026): the work alone in a thin border, its copy under
// it. A web page keeps its browser window; social formats their phone.
test("a listing, an email and print are shown on their own, a web page in its window", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const formats = ["amz_gallery", "em_full", "blog", "print"];
  await admin.from("creatives").update({ format: formats[0], formats, slide_count: null }).eq("id", frank.creativeId);
  await admin.from("copy_versions").insert({
    creative_id: frank.creativeId,
    version_no: 1,
    source: "in_app_edit",
    created_by: staffId,
    fields: {
      title: "Whey Protein Isolate, 1kg",
      bullets: "27g protein a scoop\nNo added sugar",
      subject: "Your November box is here",
      headline: "Protein that tastes like a treat",
    },
  });
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const post = page.locator(".pf-scroll [data-platform]");
  await expect(post).toHaveAttribute("data-platform", "plain", { timeout: 20_000 });
  await expect(page.locator(".phoneframe")).toHaveClass(/plain/);
  await expect(post.locator(".plain-art")).toHaveCSS("border-top-width", "1px");
  // No phone "Posts" bar.
  await expect(page.locator(".phoneframe .lpv-bar")).toHaveCount(0);
  await expect(post.locator(".plain-copy .ig-field")).toHaveText(["TitleWhey Protein Isolate, 1kg", /^Bullet Points27g protein a scoop\s+No added sugar$/]);
  const sw = page.getByLabel("Show the post as");
  await sw.selectOption("em_full");
  await expect(post.locator(".plain-copy .ig-field")).toHaveText(["Subject LineYour November box is here"]);
  await sw.selectOption("blog");
  await expect(post).toHaveAttribute("data-platform", "browser");
  await expect(page.locator(".phoneframe")).toHaveClass(/desktop/);
  await sw.selectOption("print");
  await expect(post).toHaveAttribute("data-platform", "plain");

  // A social format is back in the phone.
  await admin.from("creatives").update({ format: "ig_feed", formats: ["ig_feed", "print"] }).eq("id", frank.creativeId);
  await page.reload();
  await expect(post).toHaveAttribute("data-platform", "instagram", { timeout: 20_000 });
  await expect(page.locator(".phoneframe")).not.toHaveClass(/plain|desktop/);
  await expect(page.locator(".phoneframe .lpv-bar")).toContainText("Posts");
});

// A small gradient image, for artwork with a known shape.
function png(w: number, h: number): Buffer {
  const T = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const h0 = Buffer.alloc(13); h0.writeUInt32BE(w, 0); h0.writeUInt32BE(h, 4); h0[8] = 8; h0[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = y * (w * 3 + 1) + 1 + x * 3; raw[o] = Math.round(240 * (x / w)); raw[o + 1] = Math.round(120 + 100 * (y / h)); raw[o + 2] = 200; }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", h0), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

// Other Creative has no set size: its artwork whole, in its own shape, as
// large as fits, the border straight round it.
for (const [shape, w, h] of [["tall", 480, 600], ["wide", 900, 400]] as const) {
  test(`Other Creative's ${shape} artwork shows whole in its own shape`, async ({ page, frank }) => {
    test.setTimeout(120_000);
    const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
    await admin.from("creatives").update({ format: "general", formats: ["general"] }).eq("id", frank.creativeId);
    const img = png(w, h);
    const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-art.png`;
    await admin.storage.from("assets").upload(path, img, { contentType: "image/png" });
    const { data: asset } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: "art.png", mime_type: "image/png", bytes: img.length, created_by: staffId }).select("id").single();
    await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset!.id, created_by: staffId });
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const token = await frank.createSharedLink();
    for (const [where, pane] of [[`/creatives/${frank.creativeId}`, ".canvas"], [`/review/${token}`, ".dk-main"]] as const) {
      await page.goto(`${APP_URL}${where}`);
      const art = page.locator(".plain-art img:visible");
      await expect(art).toBeVisible({ timeout: 20_000 });
      await expect
        .poll(async () => {
          const a = (await art.boundingBox())!;
          const b = (await page.locator(".plain-art:visible").boundingBox())!;
          return Math.max(Math.abs(b.width - a.width - 2), Math.abs(b.height - a.height - 2));
        })
        .toBeLessThan(2);
      const box = (await art.boundingBox())!;
      const room = (await page.locator(pane).boundingBox())!;
      expect(Math.abs(box.width / box.height - w / h)).toBeLessThan(0.02);
      expect(box.y + box.height).toBeLessThanOrEqual(room.y + room.height);
      if (shape === "tall") expect(box.height).toBeGreaterThan(room.height * 0.6);
      else expect(box.width).toBeGreaterThan(room.width * 0.55);
    }
  });
}

// A web page (decided directly, 19 Dec 2026): a desktop window 1440 wide, as
// tall as the page allows, the page scrolling within it. An email has no
// window: its real 600px wide in a thin border, a long one scrolling in it.
test("a long email scrolls in its border, and a landing page in a desktop window", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const addArt = async (w: number, h: number, versionNo: number) => {
    const img = png(w, h);
    const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-art.png`;
    await admin.storage.from("assets").upload(path, img, { contentType: "image/png" });
    const { data: asset } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: "art.png", mime_type: "image/png", bytes: img.length, created_by: staffId }).select("id").single();
    await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: versionNo, asset_id: asset!.id, created_by: staffId });
  };
  await admin.from("creatives").update({ format: "em_full", formats: ["em_full"] }).eq("id", frank.creativeId);
  await addArt(600, 2400, 1);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const frame = page.locator(".phoneframe");
  const art = page.locator(".plain-art img");
  await expect(art).toBeVisible({ timeout: 20_000 });
  await expect.poll(async () => Math.abs((await art.boundingBox())!.width - 600)).toBeLessThan(3);
  const strip = page.locator(".plain-art");
  await expect.poll(() => strip.evaluate((e) => e.scrollHeight > e.clientHeight * 2)).toBe(true);
  const held = (await strip.boundingBox())!;
  const canvas = (await page.locator(".canvas").boundingBox())!;
  expect(held.y + held.height).toBeLessThanOrEqual(canvas.y + canvas.height);

  // A landing page its window's full width, longer than it, scrolling.
  await admin.from("creatives").update({ format: "lp", formats: ["lp"] }).eq("id", frank.creativeId);
  await addArt(1440, 6000, 2);
  await page.reload();
  const page1 = page.locator(".tb.web .ig-media img");
  await expect(page1).toBeVisible({ timeout: 20_000 });
  const scroller = page.locator(".phoneframe .pf-scroll");
  await expect.poll(() => scroller.evaluate((e) => e.scrollHeight > e.clientHeight * 3)).toBe(true);
  await scroller.evaluate((e) => (e.scrollTop = 1500));
  await expect.poll(() => scroller.evaluate((e) => e.scrollTop)).toBeGreaterThan(1000);
  // Fullscreen with its comments open (direct instruction, 19 Dec 2026):
  // the whole window in the room left, clear of the comments, padded.
  await page.locator("#vExpand").click();
  await expect(page.locator(".pexpand.on")).toBeVisible();
  await page.keyboard.press("c");
  const cmts = page.locator(".review.fscmts > .cmts");
  await expect(cmts).toBeVisible();
  await expect
    .poll(async () => {
      const f = (await frame.boundingBox())!;
      const c = (await cmts.boundingBox())!;
      return Math.round(Math.min(f.x, c.x - (f.x + f.width)));
    })
    .toBeGreaterThanOrEqual(40);
  await page.keyboard.press("Escape");
  await expect(page.locator(".pexpand.on")).toHaveCount(0);
  // No Feed for a web page or an email (direct instruction, 19 Dec 2026):
  // a social post's grid, not theirs; on its review link either.
  await expect(page.locator(".secrail-item[aria-label=Feed]")).toHaveCount(0);
  await expect(page.locator(".secrail-item[aria-label=Content]")).toBeVisible();
  const token = await frank.createSharedLink();
  const link = await page.context().newPage();
  await link.setViewportSize({ width: 1440, height: 900 });
  await link.goto(`${APP_URL}/review/${token}`);
  await expect(link.locator(".dk-bar .secrail-item[aria-label=Content]")).toBeVisible({ timeout: 20_000 });
  await expect(link.locator(".dk-bar .secrail-item[aria-label=Feed]")).toHaveCount(0);
  await link.close();
  // The browser's bar stays at the top.
  const bar = (await page.locator(".web-bar").boundingBox())!;
  const screen = (await page.locator(".pf-screen").boundingBox())!;
  expect(Math.abs(bar.y - screen.y)).toBeLessThan(2);
});

// The table's Creative column (reported directly: it still showed the old
// phone): the cell's small device and the preview on hover take the post's
// look, a phone for social formats and an iPad for Other Content's.
test("the table's Creative cell and its preview take the post's look", async ({ page, frank }) => {
  test.setTimeout(150_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const addArt = async (creativeId: string, w: number, h: number) => {
    const img = png(w, h);
    const path = `${frank.agencyId}/${creativeId}/${crypto.randomUUID()}-art.png`;
    await admin.storage.from("assets").upload(path, img, { contentType: "image/png" });
    const { data: asset } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: "art.png", mime_type: "image/png", bytes: img.length, created_by: staffId }).select("id").single();
    await admin.from("creative_versions").insert({ creative_id: creativeId, version_no: 1, asset_id: asset!.id, created_by: staffId });
  };
  // A Facebook post this month, in the Content Planner.
  await admin.from("creatives").update({ format: "fb_feed", formats: ["fb_feed"], scheduled_at: new Date().toISOString() }).eq("id", frank.creativeId);
  await addArt(frank.creativeId, 600, 315);
  // An Other Creative post due today, in an Other Content project.
  const other = await frank.createContinuousProject();
  const mem = (await admin.from("memberships").select("id").eq("user_id", staffId).eq("agency_id", frank.agencyId).single()).data!;
  await admin.from("project_access").insert({ membership_id: mem.id, project_id: other });
  const post = await frank.createContinuousCreative(other, { name: "Hoarding trial", dueOn: new Date().toISOString().slice(0, 10) });
  await admin.from("creatives").update({ format: "general", formats: ["general"] }).eq("id", post);
  await addArt(post, 480, 600);

  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const cell = page.locator(".artcell").first();
  await expect(cell.locator("img")).toBeVisible({ timeout: 20_000 });
  await expect(cell.locator(".artmini")).not.toHaveClass(/plain/);
  await cell.hover();
  await expect(page.locator(".evpop.phonepop [data-platform]")).toHaveAttribute("data-platform", "facebook", { timeout: 10_000 });
  await expect(page.locator(".evpop.phonepop")).not.toHaveClass(/plainpop/);

  await page.goto(`${APP_URL}/projects/${other}`);
  await expect(cell.locator("img")).toBeVisible({ timeout: 20_000 });
  // On its own, in its own shape (480 × 600).
  await expect(cell.locator(".artmini")).toHaveClass(/plain/);
  await expect
    .poll(async () => {
      const b = (await cell.locator(".artmini").boundingBox())!;
      return Math.round((b.width / b.height) * 10) / 10;
    })
    .toBe(0.8);
  await cell.hover();
  await expect(page.locator(".evpop.plainpop [data-platform]")).toHaveAttribute("data-platform", "plain", { timeout: 10_000 });
  await expect(page.locator(".evpop.plainpop .phonepop-notch")).toHaveCount(0);
});

// The caption scales with the phone (direct instruction, 10 Dec 2026), so
// it takes as many lines at any window height until it reaches its 11px
// floor. (A word that only just fits can move to the next line at some
// scales: text isn't measured perfectly in proportion at every size.)
test("the caption wraps the same in a tall window as in a short one", async ({ page, frank }) => {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin.from("copy_versions").insert({
    creative_id: frank.creativeId,
    version_no: 1,
    source: "in_app_edit",
    created_by: staffId,
    fields: {
      caption:
        "Trials open this Saturday for every player under fourteen. Bring boots, water and a parent, and arrive fifteen minutes early so we can warm up together before the first session starts on the main pitch.",
    },
  });
  await frank.loginAsStaff(page);
  const lineStarts = async (height: number) => {
    await page.setViewportSize({ width: 1440, height });
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    const cap = page.locator(".pf-scroll .ig-cap");
    await expect(cap).toContainText("main pitch", { timeout: 20_000 });
    // The phone settles on its size for the window first.
    await page.waitForTimeout(500);
    return cap.evaluate((el) => {
      const starts: string[] = [];
      let lastTop = -99;
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const t = walker.currentNode as Text;
        for (const m of t.data.matchAll(/\S+/g)) {
          const r = document.createRange();
          r.setStart(t, m.index!);
          r.setEnd(t, m.index! + 1);
          const top = r.getBoundingClientRect().top;
          if (Math.abs(top - lastTop) > 2) {
            starts.push(m[0]);
            lastTop = top;
          }
        }
      }
      const zoom = Number(getComputedStyle(el.closest(".phoneframe")!).getPropertyValue("--pf-zoom"));
      return { lines: starts.length, seen: parseFloat(getComputedStyle(el).fontSize) * zoom };
    });
  };
  const tall = await lineStarts(1100);
  expect(tall.lines).toBeGreaterThan(2);
  expect(tall.seen).toBeCloseTo(13.7, 1);
  // Smaller, but above the floor: as many lines.
  const mid = await lineStarts(900);
  expect(mid.seen).toBeLessThan(13);
  expect(mid.lines).toBe(tall.lines);
  // The shortest window: held at 11px.
  expect((await lineStarts(640)).seen).toBeCloseTo(11, 1);
});
