import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL, type Frank, PHONE_VIEWPORT } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// A real 3-second MP4, recorded in the test browser (no ffmpeg needed):
// the time is drawn on every frame.
async function recordVideo(page: Page): Promise<Buffer> {
  await page.goto("about:blank");
  const b64 = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 360;
    c.height = 640;
    const g = c.getContext("2d")!;
    const rec = new MediaRecorder(c.captureStream(30), { mimeType: "video/mp4" });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    const t0 = performance.now();
    await new Promise<void>((done) => {
      function frame() {
        const s = (performance.now() - t0) / 1000;
        g.fillStyle = `hsl(${(s * 90) % 360} 70% 45%)`;
        g.fillRect(0, 0, 360, 640);
        g.fillStyle = "#fff";
        g.font = "bold 90px sans-serif";
        g.fillText(s.toFixed(1), 60, 340);
        if (s < 3) requestAnimationFrame(frame);
        else done();
      }
      frame();
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    const buf = await new Blob(chunks).arrayBuffer();
    let bin = "";
    new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  });
  return Buffer.from(b64, "base64");
}

// The fixture's post as an Instagram Reel with that video as V1.
async function seedReel(page: Page, frank: Frank) {
  const video = await recordVideo(page);
  await admin.from("creatives").update({ formats: ["ig_reel"], slide_count: null }).eq("id", frank.creativeId);
  const key = `${frank.agencyId}/${frank.creativeId}/seed-reel.mp4`;
  await admin.storage.from("assets").upload(key, video, { contentType: "video/mp4", upsert: true });
  const { data: staffUser } = await admin.from("users").select("id").eq("email", frank.staffEmail).single();
  const { data: asset } = await admin
    .from("assets")
    .insert({
      agency_id: frank.agencyId,
      storage_key: key,
      filename: "reel.mp4",
      mime_type: "video/mp4",
      bytes: video.length,
      created_by: staffUser!.id,
    })
    .select("id")
    .single();
  const { data: version } = await admin
    .from("creative_versions")
    .insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset!.id, created_by: staffUser!.id })
    .select("id")
    .single();
  return version!.id as string;
}

async function clickTimelineAt(page: Page, scope: string, fraction: number) {
  const track = page.locator(`${scope} .vtrack`);
  // A 9:16 Reel pushes the timeline below the fold.
  await track.scrollIntoViewIfNeeded();
  const box = (await track.boundingBox())!;
  await page.mouse.click(box.x + box.width * fraction, box.y + box.height / 2);
}

const videoTime = (page: Page, scope: string) =>
  page.locator(`${scope} video`).evaluate((v) => (v as HTMLVideoElement).currentTime);

test("on the post page, comments made at a moment sit on the timeline and jump back to it", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const versionId = await seedReel(page, frank);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  // Loaded: the recording is about three seconds (0:02 or 0:03).
  await expect(page.locator(".vtime")).toContainText(/\/ 0:0[23]/, { timeout: 15_000 });

  // Stop half way: a comment is attached to that moment.
  await clickTimelineAt(page, ".ig-media", 0.5);
  const half = await videoTime(page, ".ig-media");
  expect(half).toBeGreaterThan(1.2);
  expect(half).toBeLessThan(1.8);
  // The box says so itself (direct instruction, 11 Dec 2026).
  await expect(page.getByPlaceholder("Add a comment at 0:01…").last()).toBeVisible();
  await page.getByPlaceholder("Add a comment at 0:01…").last().fill("At the middle");
  await page.getByRole("button", { name: "Post", exact: true }).last().click();
  await expect(page.locator(".cmt", { hasText: "At the middle" })).toContainText("0:01");

  // A pin on the same frame.
  await page.getByTitle("Pin comment").click();
  await page.locator(".ig-media .annot-layer").scrollIntoViewIfNeeded();
  const frame = (await page.locator(".ig-media .annot-layer").boundingBox())!;
  await page.mouse.click(frame.x + frame.width * 0.3, frame.y + frame.height * 0.4);
  // Straight to the comments' own box (direct instruction), asking what
  // the pin is about.
  const mainBox = page.locator("aside.cmts > .composer");
  await expect(mainBox.locator(".cdraft")).toHaveText("Pin 1 · 0:01");
  await expect(mainBox.locator("textarea")).toHaveAttribute("placeholder", "Say what this is about…");
  await expect(mainBox.locator("textarea")).toBeFocused();
  await page.keyboard.type("Pin here");
  await mainBox.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.locator(".cmt", { hasText: "Pin here" })).toContainText("Pin 1 · 0:01");
  // Comments show the moment they're posted; wait for both saves.
  await expect(page.locator(".cmt.pending")).toHaveCount(0);

  const { data: rows } = await admin
    .from("comments")
    .select("body, anchor, creative_version_id")
    .eq("creative_id", frank.creativeId)
    .in("body", ["At the middle", "Pin here"]);
  for (const r of rows!) {
    expect(r.creative_version_id).toBe(versionId);
    expect(Math.abs((r.anchor as { t: number }).t - half)).toBeLessThan(0.05);
  }
  expect(rows!.map((r) => (r.anchor as { type: string }).type).sort()).toEqual(["pin", "time"]);

  // Both are markers; away from that moment the pin isn't on the frame.
  await expect(page.locator(".ig-media .vmark")).toHaveCount(2);
  await clickTimelineAt(page, ".ig-media", 0.02);
  await expect(page.locator(".ig-media .annot-pin")).toHaveCount(0);

  // The pin's marker goes back to its moment, shows the pin, and picks its comment.
  await page.locator(".ig-media .vmark.pin").click();
  expect(Math.abs((await videoTime(page, ".ig-media")) - half)).toBeLessThan(0.05);
  await expect(page.locator(".ig-media .annot-pin")).toHaveCount(1);
  await expect(page.locator(".cmt.act")).toContainText("Pin here");

  // So does picking a comment in the list.
  await clickTimelineAt(page, ".ig-media", 0.95);
  await page.locator(".cmt", { hasText: "At the middle" }).click();
  expect(Math.abs((await videoTime(page, ".ig-media")) - half)).toBeLessThan(0.05);
});

test("on the review link, a guest can comment at a moment and jump back to it", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedReel(page, frank);
  // Only the client's own people comment on a link (phase77).
  await frank.createClientContact("Guest Viewer", "guest@example.invalid");
  const token = await frank.createSharedLink();
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto(`${APP_URL}/review/${token}`);
  const scope = ".phone .ig-media";
  await expect(page.locator(`${scope} .vtime`)).toContainText(/\/ 0:0[23]/, { timeout: 15_000 });

  await clickTimelineAt(page, scope, 0.5);
  const at = await videoTime(page, scope);
  const phone = page.locator(".phone");
  await expect(phone.getByPlaceholder("Add a comment at 0:01…")).toBeVisible();
  await phone.locator("select").first().selectOption({ label: "Guest Viewer" });
  await phone.getByPlaceholder("Add a comment at 0:01…").fill("Guest at a moment");
  await phone.getByRole("button", { name: "Post", exact: true }).click();
  await expect(phone.locator(".m-cmt:not(.pending)", { hasText: "Guest at a moment" })).toContainText("0:01", { timeout: 15_000 });
  // Posting reloads the review; the video stays where it was.
  expect(Math.abs((await videoTime(page, scope)) - at)).toBeLessThan(0.05);

  const { data: row } = await admin
    .from("comments")
    .select("anchor, creative_version_id")
    .eq("creative_id", frank.creativeId)
    .eq("body", "Guest at a moment")
    .single();
  expect((row!.anchor as { type: string }).type).toBe("time");
  expect(Math.abs((row!.anchor as { t: number }).t - at)).toBeLessThan(0.05);
  expect(row!.creative_version_id).not.toBeNull();

  // Its badge, and its marker, go back to that moment.
  await clickTimelineAt(page, scope, 0.02);
  await phone.locator(".m-cmt", { hasText: "Guest at a moment" }).getByRole("button", { name: /^Go to/ }).click();
  expect(Math.abs((await videoTime(page, scope)) - at)).toBeLessThan(0.05);
  await expect(page.locator(`${scope} .vmark`)).toHaveCount(1);
});

// A 2-slide carousel: slide 1 an image, slide 2 the recorded video.
async function seedMixedCarousel(page: Page, frank: Frank) {
  const video = await recordVideo(page);
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAEhgGAj4c+ZQAAAABJRU5ErkJggg==",
    "base64",
  );
  await admin.from("creatives").update({ formats: ["ig_carousel"], slide_count: 2 }).eq("id", frank.creativeId);
  const { data: staffUser } = await admin.from("users").select("id").eq("email", frank.staffEmail).single();
  const files = [
    { key: `${frank.agencyId}/${frank.creativeId}/mixed-1.png`, body: png, mime: "image/png", name: "one.png" },
    { key: `${frank.agencyId}/${frank.creativeId}/mixed-2.mp4`, body: video, mime: "video/mp4", name: "two.mp4" },
  ];
  const ids: string[] = [];
  for (const f of files) {
    await admin.storage.from("assets").upload(f.key, f.body, { contentType: f.mime, upsert: true });
    const { data } = await admin
      .from("assets")
      .insert({ agency_id: frank.agencyId, storage_key: f.key, filename: f.name, mime_type: f.mime, bytes: f.body.length, created_by: staffUser!.id })
      .select("id")
      .single();
    ids.push(data!.id);
  }
  const { data: version } = await admin
    .from("creative_versions")
    .insert({ creative_id: frank.creativeId, version_no: 1, asset_id: ids[0], created_by: staffUser!.id })
    .select("id")
    .single();
  await admin.from("creative_version_slides").insert(ids.map((asset_id, i) => ({ creative_version_id: version!.id, position: i + 1, asset_id })));
}

test("a carousel's video slide has its own timeline, and its comments stay on that slide", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedMixedCarousel(page, frank);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const media = page.locator(".ig-media");
  await expect(media.locator(".car-count")).toHaveText("1 / 2");
  await expect(media.locator(".vplayer")).toHaveCount(0);

  await media.getByRole("button", { name: "Next slide" }).click();
  await expect(media.locator(".vtime")).toContainText(/\/ 0:0[23]/, { timeout: 15_000 });
  // The dots under the picture, above Instagram's icons (direct instruction, 13
  // Dec 2026), so never on the video's controls; the second lit.
  await expect(media.locator(".car-dots")).toHaveCount(0);
  await expect(page.locator(".ig .pp-dots i.on")).toHaveCount(1);
  await expect(page.locator(".ig .pp-dots i").nth(1)).toHaveClass("on");
  await clickTimelineAt(page, ".ig-media", 0.5);
  // Paused, the box names the moment ("Add a comment at 0:01…").
  await page.getByPlaceholder(/^Add a comment at 0:0\d…$/).last().fill("On the video slide");
  // Public, so the client sees it (and its marker) on the review link.
  await page.locator("aside.cmts > .composer").getByRole("checkbox", { name: "Private" }).uncheck();
  await page.getByRole("button", { name: "Post", exact: true }).last().click();
  await expect(page.locator(".cmt", { hasText: "On the video slide" })).toContainText("0:01");
  await expect(page.locator(".cmt.pending")).toHaveCount(0);
  const { data: row } = await admin.from("comments").select("anchor").eq("creative_id", frank.creativeId).eq("body", "On the video slide").single();
  expect((row!.anchor as { type: string; slide: number }).type).toBe("time");
  expect((row!.anchor as { slide: number }).slide).toBe(2);
  await expect(media.locator(".vmark")).toHaveCount(1);

  // From slide 1, picking that comment goes to slide 2 and its moment.
  await media.getByRole("button", { name: "Previous slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("1 / 2");
  await page.locator(".cmt", { hasText: "On the video slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("2 / 2");
  await expect.poll(async () => Math.abs((await videoTime(page, ".ig-media")) - 1.5)).toBeLessThan(0.4);

  // A guest on the review link: same slide, own timeline. Only the
  // client's own people comment on a link (phase77). Signed out: signed in
  // as the team, the link shows the post's own comments (phase150).
  await frank.createClientContact("Guest Viewer", "guest@example.invalid");
  const token = await frank.createSharedLink();
  page = await (await page.context().browser()!.newContext({ viewport: PHONE_VIEWPORT })).newPage();
  await page.goto(`${APP_URL}/review/${token}`);
  const scope = ".phone .ig-media";
  await expect(page.locator(`${scope} .car-count`)).toHaveText("1 / 2", { timeout: 15_000 });
  await page.locator(scope).getByRole("button", { name: "Next slide" }).click();
  await expect(page.locator(`${scope} .vtime`)).toContainText(/\/ 0:0[23]/, { timeout: 15_000 });
  await expect(page.locator(`${scope} .vmark`)).toHaveCount(1);
  await clickTimelineAt(page, scope, 0.25);
  const phone = page.locator(".phone");
  await phone.locator("select").first().selectOption({ label: "Guest Viewer" });
  await phone.getByPlaceholder(/^Add a comment at 0:0\d…$/).fill("Guest on slide two");
  await phone.getByRole("button", { name: "Post", exact: true }).click();
  await expect(phone.locator(".m-cmt:not(.pending)", { hasText: "Guest on slide two" })).toBeVisible({ timeout: 15_000 });
  const { data: guest } = await admin.from("comments").select("anchor").eq("creative_id", frank.creativeId).eq("body", "Guest on slide two").single();
  expect((guest!.anchor as { slide: number }).slide).toBe(2);
});

// A heavier recording than recordVideo: full Reel size, a high bitrate
// and a sound track, like a phone export.
async function recordHeavyVideo(page: Page): Promise<Buffer> {
  await page.goto(`${APP_URL}/login`);
  const b64 = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 1080;
    c.height = 1920;
    const g = c.getContext("2d")!;
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    const dest = audio.createMediaStreamDestination();
    tone.connect(dest);
    tone.start();
    const stream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
    // H.264 and AAC, like a phone or editing-app export.
    const rec = new MediaRecorder(stream, { mimeType: "video/mp4;codecs=avc1,mp4a.40.2", videoBitsPerSecond: 12_000_000 });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    rec.start();
    const t0 = performance.now();
    await new Promise<void>((done) => {
      function frame() {
        const s = (performance.now() - t0) / 1000;
        // Noise-like detail, so the encoder has real work (and bytes) to do.
        for (let i = 0; i < 400; i++) {
          g.fillStyle = `hsl(${(i * 37 + s * 200) % 360} 70% ${30 + (i % 40)}%)`;
          g.fillRect((i * 97 + s * 300) % 1080, (i * 53) % 1920, 60, 60);
        }
        if (s < 4) requestAnimationFrame(frame);
        else done();
      }
      frame();
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    tone.stop();
    const buf = await new Blob(chunks).arrayBuffer();
    let bin = "";
    new Uint8Array(buf).forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin);
  });
  return Buffer.from(b64, "base64");
}

test("a video is compressed to a 720p review copy before it's uploaded", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const heavy = await recordHeavyVideo(page);
  await admin.from("creatives").update({ formats: ["ig_reel"], slide_count: null }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: /^Upload (Video|Creative|Creatives)$/ }).click();
  await page.locator('.mtabbody input[type="file"]').first().setInputFiles({ name: "phone-export.mp4", mimeType: "video/mp4", buffer: heavy });
  const save = page.getByRole("button", { name: "Save Creative V1" });
  // Each piece of the upload held a moment, so the Uploading step stays on
  // screen long enough to see: against a local database it's otherwise over
  // at once.
  await page.route("**/storage/v1/**", async (route) => {
    if (route.request().method() !== "GET") await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  await save.click();
  // The uploader shows each stage: compressing, then uploading with its size.
  // This recording reports itself read before the encoder is done, so the
  // bar may already say it's finishing.
  await expect(page.getByRole("progressbar", { name: /Compressing video|Finishing compression/ })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".upbar")).toContainText(/(Compressing video|Finishing compression…)\s*\d+%/);
  await expect(page.getByRole("progressbar", { name: "Uploading" })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".upbar")).toContainText(/Uploading\s*\d+% · [\d.]+MB of [\d.]+MB/);
  await expect(page.getByText("Saved as version 1.")).toBeVisible({ timeout: 90_000 });

  const { data: v } = await admin
    .from("creative_versions")
    .select("asset:assets(storage_key, bytes, mime_type, filename)")
    .eq("creative_id", frank.creativeId)
    .single();
  const asset = v!.asset as unknown as { storage_key: string; bytes: number; mime_type: string; filename: string };
  expect(asset.mime_type).toBe("video/mp4");
  // This recording is close to random noise, an encoder's worst case; a
  // real 15-second, 28.2MB Reel came out at 1.73MB.
  expect(asset.bytes).toBeLessThan(heavy.length * 0.6);

  // What's stored really is a 720 × 1280 H.264 video with its sound.
  const { data: blob } = await admin.storage.from("assets").download(asset.storage_key);
  const mb = await import("mediabunny");
  const input = new mb.Input({ source: new mb.BufferSource(Buffer.from(await blob!.arrayBuffer())), formats: mb.ALL_FORMATS });
  const video = (await input.getPrimaryVideoTrack())!;
  expect([video.displayWidth, video.displayHeight]).toEqual([720, 1280]);
  expect(video.codec).toBe("avc");
  expect((await input.getPrimaryAudioTrack())?.codec).toBe("aac");
});

// A Reel's expand button (direct instruction): over the video's top right,
// on the post page and a review link; it fills the phone's screen with the
// player, timeline and all — inside the phone, not the computer's screen
// (direct instruction) — and puts it back.
test("a Reel's video expands to fill the phone and back, on the post page and a review link", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedReel(page, frank);
  await admin.from("creatives").update({ format: "ig_reel" }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  // Opened already filling the phone's screen (direct instruction, 10 Dec
  // 2026): the phone's screen exactly, not the browser's full screen.
  const collapse = page.getByRole("button", { name: "Collapse video" });
  await expect(collapse).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  {
    const player = (await page.locator(".vplayer.full").boundingBox())!;
    const screen = (await page.locator(".pf-screen").boundingBox())!;
    for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(player[k] - screen[k])).toBeLessThan(2);
  }
  await collapse.click();
  const expand = page.getByRole("button", { name: "Expand video" });
  await expect(expand).toBeVisible();
  // Sticky (direct instruction): scrolled until the video's top is under
  // the phone's top bar, the button stays just below the bar.
  const belowBar = () =>
    page.evaluate(() => {
      const sc = document.querySelector(".pf-scroll")!;
      sc.scrollTo(0, 150);
      return {
        button: document.querySelector(".vexpand")!.getBoundingClientRect().top - sc.getBoundingClientRect().top,
        video: document.querySelector(".vframe")!.getBoundingClientRect().top - sc.getBoundingClientRect().top,
      };
    });
  await expect.poll(async () => (await belowBar()).video).toBeLessThan(0);
  const at = await belowBar();
  expect(at.button).toBeGreaterThan(0);
  expect(at.button).toBeLessThan(15);
  await page.evaluate(() => document.querySelector(".pf-scroll")!.scrollTo(0, 0));
  await expand.click();
  // Not the browser's full screen: the phone's screen, exactly.
  expect(await page.evaluate(() => document.fullscreenElement)).toBeNull();
  const player = (await page.locator(".vplayer.full").boundingBox())!;
  const screen = (await page.locator(".pf-screen").boundingBox())!;
  for (const k of ["x", "y", "width", "height"] as const) expect(Math.abs(player[k] - screen[k])).toBeLessThan(2);
  await expect(page.locator(".vplayer.full .vtrack")).toBeVisible();
  await page.getByRole("button", { name: "Collapse video" }).click();
  await expect(page.locator(".vplayer.full")).toHaveCount(0);
  // Esc puts it back too.
  await expand.click();
  await page.keyboard.press("Escape");
  await expect(page.locator(".vplayer.full")).toHaveCount(0);

  // A review link on a computer opens it full too.
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  await expect(page.getByRole("button", { name: "Collapse video" }).filter({ visible: true })).toBeVisible({ timeout: 20_000 });
});

// A Reel on a review link on a phone (reported directly): the expand
// button stays inside the video below the post's sticky header as it
// scrolls, and expanded, the timeline fits on the screen.
test.describe("on a phone", () => {
  test.use({ viewport: PHONE_VIEWPORT });
  test("a Reel's expand button stays in the video, and its timeline fits when expanded", async ({ page, frank }) => {
    test.setTimeout(90_000);
    await seedReel(page, frank);
    await admin.from("creatives").update({ format: "ig_reel" }).eq("id", frank.creativeId);
    const token = await frank.createSharedLink();
    await page.goto(`${APP_URL}/review/${token}`);
    const expand = page.getByRole("button", { name: "Expand video" });
    await expect(expand).toBeVisible({ timeout: 20_000 });
    // The video fills the post's width, as on Instagram (no black bars).
    const media = (await page.locator(".m-card .ig-media").first().boundingBox())!;
    const video = (await page.locator(".m-card .vframe").first().boundingBox())!;
    expect(Math.abs(video.width - media.width)).toBeLessThan(2);
    // Scrolled until the header sticks over the video's top.
    await page.evaluate(() => document.querySelector(".ph-screen")!.scrollBy(0, 420));
    const box = (s: string) => page.locator(s).first().boundingBox();
    // Stuck at the top of the post's screen, under the bar saying who's
    // looking (direct instruction, 14 Dec 2026).
    const under = (await box(".rv-bar"))!;
    // 14px below it, the page's grey between (direct instruction, 15 Dec 2026).
    await expect.poll(async () => Math.abs((await box(".m-card .ig-h"))!.y - (under.y + under.height + 14))).toBeLessThan(2);
    const head = (await box(".m-card .ig-h"))!;
    const btn = (await box(".vexpand"))!;
    const frame = (await box(".vframe"))!;
    expect(btn.y).toBeGreaterThanOrEqual(head.y + head.height);
    expect(btn.x + btn.width).toBeLessThanOrEqual(frame.x + frame.width);
    // A shorter screen, as a phone's browser bars leave it.
    await page.setViewportSize({ width: 390, height: 640 });
    await page.locator(".vexpand").click();
    // Expanded, the video as large as the screen allows (here its full
    // height), the timeline over its foot (reported directly).
    const bar = page.locator(".vplayer.full .vbar");
    await expect(bar).toBeVisible();
    const b = (await bar.boundingBox())!;
    const f = (await page.locator(".vplayer.full .vframe").boundingBox())!;
    expect(f.height === 640 || f.width === 390 ? true : `${f.width}x${f.height}`).toBe(true);
    expect(Math.abs(b.y + b.height - (f.y + f.height))).toBeLessThan(2);
    // The button 10px in from the video's own top and right, as on the
    // page (reported directly: it floated lower, then sat too near the
    // edge, then wanted the page's spacing), 36px across.
    const c = (await page.getByRole("button", { name: "Collapse video" }).boundingBox())!;
    expect(Math.round(c.y - f.y)).toBe(10);
    expect(Math.round(f.x + f.width - c.x - c.width)).toBe(10);
    expect(Math.round(c.width)).toBe(36);
    await page.screenshot({ path: `${process.env.SHOT_DIR ?? "test-results"}/reel-expanded-phone.png` });
  });
});

// Pin and Area wherever there's artwork (direct instruction, 7 Dec 2026):
// on a phone, on a review link's Reel, and in Fullscreen.
test("on a phone, a client pins a Reel's frame on a review link, at its moment", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedReel(page, frank);
  await frank.createClientContact("Guest Viewer", "guest@example.invalid");
  const token = await frank.createSharedLink();
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto(`${APP_URL}/review/${token}`);
  const scope = ".phone .ig-media";
  await expect(page.locator(`${scope} .vtime`)).toContainText(/\/ 0:0[23]/, { timeout: 15_000 });
  await clickTimelineAt(page, scope, 0.5);
  const at = await videoTime(page, scope);
  const phone = page.locator(".phone");
  // Pin is there on a phone, and on a Reel; picked, the post comes into view.
  await phone.getByRole("button", { name: "Pin comment" }).click();
  await expect(page.locator(`${scope} .annot-layer.active`)).toBeVisible();
  await expect(page.locator(scope)).toBeInViewport();
  // Once it's done scrolling there.
  const settled = async (sel: string) => {
    let last = -1;
    await expect.poll(async () => {
      const y = (await page.locator(sel).boundingBox())!.y;
      const same = Math.abs(y - last) < 0.5;
      last = y;
      return same;
    }).toBe(true);
  };
  await settled(`${scope} .annot-layer`);
  const layer = (await page.locator(`${scope} .annot-layer`).boundingBox())!;
  await page.mouse.click(layer.x + layer.width * 0.4, layer.y + layer.height * 0.3);
  // Placed: back to the box, which says what it's on.
  await expect(phone.locator(".cdraft")).toContainText("Pin 1");
  await expect(phone.locator(".m-bar textarea")).toBeInViewport();
  await phone.locator("select").first().selectOption({ label: "Guest Viewer" });
  await phone.locator(".m-bar textarea").fill("Move the logo here");
  await phone.getByRole("button", { name: "Post", exact: true }).click();
  await expect
    .poll(async () => (await admin.from("comments").select("anchor").eq("creative_id", frank.creativeId).eq("body", "Move the logo here").maybeSingle()).data?.anchor ?? null)
    .not.toBeNull();
  const anchor = (await admin.from("comments").select("anchor").eq("creative_id", frank.creativeId).eq("body", "Move the logo here").single()).data!.anchor as {
    type: string;
    x: number;
    t: number;
  };
  expect(anchor.type).toBe("pin");
  expect(Math.abs(anchor.x - 0.4)).toBeLessThan(0.02);
  expect(Math.abs(anchor.t - at)).toBeLessThan(0.05);
});

test("on a phone, the team draws an area on a post with a finger; Pin works in Fullscreen", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedReel(page, frank);
  await page.setViewportSize(PHONE_VIEWPORT);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".mpost .ig-media video")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Area comment" }).filter({ visible: true }).click();
  const layer = page.locator(".mpost .ig-media .annot-layer.active");
  await expect(layer).toBeVisible();
  let lastY = -1;
  await expect.poll(async () => {
    const y = (await layer.boundingBox())!.y;
    const same = Math.abs(y - lastY) < 0.5;
    lastY = y;
    return same;
  }).toBe(true);
  // The layer takes the finger, so the page doesn't scroll.
  await expect(layer).toHaveCSS("touch-action", "none");
  const b = (await layer.boundingBox())!;
  const at = (fx: number, fy: number) => ({ clientX: b.x + b.width * fx, clientY: b.y + b.height * fy, pointerType: "touch", pointerId: 7, bubbles: true, isPrimary: true });
  await layer.dispatchEvent("pointerdown", at(0.2, 0.2));
  await layer.dispatchEvent("pointermove", at(0.5, 0.45));
  await layer.dispatchEvent("pointerup", at(0.5, 0.45));
  await expect(page.locator(".mpost .cdraft")).toContainText("Area 1");
  await expect(page.locator(".mpost .composer textarea")).toBeInViewport();

  // A computer's Fullscreen: Pin and Area there too.
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await page.getByRole("button", { name: "See the phone full size" }).click({ timeout: 20_000 });
  await page.keyboard.press("c");
  await expect(page.locator("aside.cmts")).toBeVisible();
  await expect(page.locator("aside.cmts").getByRole("button", { name: "Pin comment" })).toBeEnabled();
  await page.locator("aside.cmts").getByRole("button", { name: "Pin comment" }).click();
  const fsLayer = page.locator(".ig-media .annot-layer.active").filter({ visible: true }).first();
  await expect(fsLayer).toBeVisible();
  // The Reel, open full, goes back to its own size for the Pin (7 Dec
  // 2026): measured once it's settled.
  let lastFy = -1;
  await expect.poll(async () => {
    const y = (await fsLayer.boundingBox())!.y;
    const same = Math.abs(y - lastFy) < 0.5;
    lastFy = y;
    return same;
  }).toBe(true);
  const f = (await fsLayer.boundingBox())!;
  await page.mouse.click(f.x + f.width * 0.25, f.y + f.height * 0.75);
  await expect(page.locator("aside.cmts .cdraft")).toContainText("Pin");
  // Where it was put on the video, on the full-size phone. Once placed,
  // the Reel fills the phone again, the pin with it, so it's measured
  // against the video as it is now.
  const pin = page.locator(".ig-media .annot-pin").filter({ visible: true }).first();
  await expect(pin).toBeVisible();
  const now = (await pin.locator("xpath=ancestor::*[contains(@class,'annot-layer')][1]").boundingBox())!;
  const p = (await pin.boundingBox())!;
  expect(Math.abs((p.x + p.width / 2 - now.x) / now.width - 0.25)).toBeLessThan(0.03);
  expect(Math.abs((p.y + p.height / 2 - now.y) / now.height - 0.75)).toBeLessThan(0.03);
});

// The timeline is clicked or dragged anywhere, paused or playing, and the
// video goes there, playing on if it was (direct instruction, 10 Dec 2026);
// the label following the pointer says how to read the caption, Collapse
// first while the Reel fills the phone.
test("a Reel's timeline takes a click or a drag anywhere, and the pointer's label says how to read the caption", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedReel(page, frank);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Bakers know that a lot goes into one cake.\n\nEvery layer, every hour.\n\nOrder yours today." });
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const video = page.locator(".vplayer video");
  await expect(page.locator(".vplayer.full video")).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => video.evaluate((v) => (v as HTMLVideoElement).duration || 0)).toBeGreaterThan(1);
  const state = () => video.evaluate((v) => ({ at: (v as HTMLVideoElement).currentTime / (v as HTMLVideoElement).duration, playing: !(v as HTMLVideoElement).paused }));

  // The label: Collapse first while it fills the phone, no tooltip of the
  // video's own.
  const phone = (await page.locator(".phoneframe").boundingBox())!;
  await page.mouse.move(phone.x + phone.width / 2, phone.y + phone.height / 3);
  await page.mouse.move(phone.x + phone.width / 2 + 5, phone.y + phone.height / 3 + 5);
  await expect(page.locator(".scrollhint-tip")).toHaveText("Collapse and scroll to read the caption");
  await expect(page.locator(".vframe")).not.toHaveAttribute("title");

  const track = page.locator(".vtrack");
  const t = (await track.boundingBox())!;
  const y = t.y + t.height / 2;
  // Paused: a click goes there, still paused.
  await page.mouse.click(t.x + t.width * 0.7, y);
  await expect.poll(async () => (await state()).at).toBeGreaterThan(0.6);
  expect((await state()).playing).toBe(false);
  // Playing: a click goes there and plays on.
  await video.evaluate((v) => (v as HTMLVideoElement).play());
  await page.mouse.click(t.x + t.width * 0.1, y);
  const afterClick = await state();
  expect(afterClick.at).toBeLessThan(0.35);
  expect(afterClick.playing).toBe(true);
  // Dragged along: it follows, then plays on from where it's let go.
  await page.mouse.move(t.x + t.width * 0.1, y);
  await page.mouse.down();
  await page.mouse.move(t.x + t.width * 0.5, y, { steps: 5 });
  await page.mouse.up();
  const afterDrag = await state();
  expect(afterDrag.at).toBeGreaterThan(0.4);
  expect(afterDrag.playing).toBe(true);
  await video.evaluate((v) => (v as HTMLVideoElement).pause());

  // Collapsed: the caption's under it.
  await page.getByRole("button", { name: "Collapse video" }).click();
  await page.mouse.move(5, 5);
  await page.mouse.move(phone.x + phone.width / 2, phone.y + phone.height / 3);
  await expect(page.locator(".scrollhint-tip")).toHaveText("Scroll to read the caption");

  // In Fullscreen too, in front of its dark, not behind it (reported
  // directly, 15 Dec 2026).
  await page.mouse.move(5, 5);
  await page.getByRole("button", { name: "See the phone full size" }).click();
  await expect(page.getByRole("dialog", { name: "The post full size" })).toBeVisible();
  const big = (await page.locator(".pexpand.on .phoneframe").boundingBox())!;
  await page.mouse.move(big.x + big.width / 2, big.y + big.height / 3);
  await page.mouse.move(big.x + big.width / 2 + 5, big.y + big.height / 3 + 5);
  const tip = page.locator(".scrollhint-tip");
  await expect(tip).toBeVisible();
  // It lets the pointer through, so it's compared by layer, not by what's
  // under the pointer.
  const layer = (sel: string) => page.locator(sel).first().evaluate((el) => Number(getComputedStyle(el).zIndex));
  expect(await layer(".scrollhint-tip")).toBeGreaterThan(await layer(".pexpand.on"));
  if (process.env.TMP_SHOT) await page.screenshot({ path: process.env.TMP_SHOT });
});

// Another caption or headline picked in Versions takes a video filling the
// phone back to its own size, so the words picked show (direct
// instruction, 17 Dec 2026), on a review link as on the post's page.
test("picking another caption in Versions takes a full-size video back to its own size", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await seedReel(page, frank);
  await admin.from("creatives").update({ format: "meta_feed", formats: ["meta_feed"], stage: 4, caption_count: 2, headline_count: 2 }).eq("id", frank.creativeId);
  const { data: staffUser } = await admin.from("users").select("id").eq("email", frank.staffEmail).single();
  await admin
    .from("copy_versions")
    .insert({ creative_id: frank.creativeId, version_no: 1, source: "in_app_edit", created_by: staffUser!.id, fields: { primary: "Caption A words", primary_b: "Caption B words", headline: "Head A", headline_b: "Head B" } });
  const token = await frank.createSharedLink();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/review/${token}`);
  await expect(page.locator(".vplayer.full")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Versions" }).click();
  await page.getByRole("dialog", { name: "Versions" }).locator("#vCaption").selectOption({ label: "B" });
  await expect(page.locator(".vplayer.full")).toHaveCount(0);
  await expect(page.locator(".phoneframe")).toContainText("Caption B words");
  // And brought into view on the phone's screen (direct instruction, 17
  // Dec 2026): the caption, then, picked next, the headline.
  const onScreen = (sel: string) =>
    page.evaluate((s) => {
      const el = document.querySelector(`.phoneframe ${s}`)!.getBoundingClientRect();
      const screen = document.querySelector(".phoneframe .pf-scroll")!.getBoundingClientRect();
      return el.top >= screen.top - 1 && el.bottom <= screen.bottom + 1;
    }, sel);
  await expect.poll(() => onScreen(".ig-cap")).toBe(true);
  await page.locator(".phoneframe .pf-scroll").evaluate((el) => (el.scrollTop = 0));
  await page.getByRole("dialog", { name: "Versions" }).locator("#vHeadline").selectOption({ label: "B" });
  await expect.poll(() => onScreen(".pp-ctabar")).toBe(true);
  // Reset: A again, and the video filling the phone again, as it opened
  // (direct instruction, 17 Dec 2026).
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator(".vplayer.full")).toBeVisible();
  await expect(page.locator(".phoneframe")).toContainText("Caption A words");

  // On a phone, the page brings it into view.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`${APP_URL}/review/${token}`);
  await page.getByRole("button", { name: "Versions" }).click({ timeout: 20_000 });
  await page.getByRole("dialog", { name: "Versions" }).locator("#vCaption").selectOption({ label: "B" });
  await expect
    .poll(() =>
      page.evaluate(() => {
        const cap = [...document.querySelectorAll(".m-card .ig-cap")].find((e) => e.getClientRects().length)!.getBoundingClientRect();
        return cap.top >= 0 && cap.bottom <= window.innerHeight + 1;
      }),
    )
    .toBe(true);
  await expect(page.locator(".m-card .vplayer.full")).toHaveCount(0);

  // The post's page in Frank: the same, Reset filling the phone again.
  await page.setViewportSize({ width: 1440, height: 900 });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".vplayer.full")).toBeVisible({ timeout: 20_000 });
  await page.getByRole("button", { name: "Versions" }).click();
  await page.getByRole("dialog", { name: "Versions" }).locator("#vCaption").selectOption({ label: "B" });
  await expect(page.locator(".vplayer.full")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(page.locator(".vplayer.full")).toBeVisible();
});
