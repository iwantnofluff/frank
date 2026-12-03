import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// Check Creative (direct instruction): the latest artwork, slide by slide,
// against its saved Text on Image. A live AI answer is checked by hand, never
// here: these cover what's decided before any AI call.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function openChecks(page: import("@playwright/test").Page, creativeId: string) {
  await page.goto(`${APP_URL}/creatives/${creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Checks" }).click({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
}
const usage = async (agencyId: string) =>
  (await admin.from("ai_usage_events").select("id", { count: "exact", head: true }).eq("agency_id", agencyId)).count ?? 0;

test("Check Creative waits for artwork and Text on Image, and says why", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await openChecks(page, frank.creativeId);
  const button = page.getByRole("button", { name: "Check Creative" });
  await expect(button).toBeDisabled();
  await expect(page.getByText("Upload the artwork first, then check it against its Text on Image.")).toBeVisible();
  // The placeholder's made-up results are gone.
  await expect(page.getByText(/placeholder output/)).toHaveCount(0);
  await page.getByRole("button", { name: "Cancel" }).click();

  await frank.createArtworkVersion(frank.creativeId, 1, "art.png");
  await openChecks(page, frank.creativeId);
  await expect(button).toBeDisabled();
  await expect(page.getByText("Write the Text on Image on the Production tab first, then check the artwork against it.")).toBeVisible();
});

test("Check Creative needs a Claude model, and says so without calling the AI", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("agencies").update({ ai_default_model: "gpt-4.1" }).eq("id", frank.agencyId);
  await admin.from("creatives").update({ slide_text: ["We spot the problem"] }).eq("id", frank.creativeId);
  await frank.createArtworkVersion(frank.creativeId, 1, "art.png");
  await frank.loginAsStaff(page);
  await openChecks(page, frank.creativeId);
  await page.getByRole("button", { name: "Check Creative" }).click();
  await expect(page.getByText(/needs a Claude model\. An Owner or Admin can choose one in Settings → AI Governance → Drafting Model\./)).toBeVisible({ timeout: 15_000 });
  expect(await usage(frank.agencyId)).toBe(0);
});

test("artwork Frank can't read is said for its slide, with no AI call; a client is refused", async ({ page, browser, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ slide_text: ["We spot the problem"] }).eq("id", frank.creativeId);
  // An asset row with no file behind it: nothing to send.
  await frank.createArtworkVersion(frank.creativeId, 1, "missing.png");
  await frank.loginAsStaff(page);
  await openChecks(page, frank.creativeId);
  await page.getByRole("button", { name: "Check Creative" }).click();
  const finding = page.getByRole("region", { name: "Check Creative findings" }).locator("li", { hasText: "Image 1" });
  await expect(finding).toContainText("Frank couldn't read this image's artwork", { timeout: 15_000 });
  expect(await usage(frank.agencyId)).toBe(0);

  // And the team only: a client, signed in, is refused.
  const ctx = await browser.newContext();
  const cp = await ctx.newPage();
  await frank.loginAsClient(cp);
  const res = await cp.request.post(`${APP_URL}/api/ai/check-creative`, { data: { creativeId: frank.creativeId } });
  expect(res.status()).toBe(403);
  await ctx.close();
});

test("findings are acknowledged or ignored, and Add To Comments fills a box with the acknowledged, to edit and post", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ slide_text: ["We spot the problem", "Book a free call now", "Hi"] }).eq("id", frank.creativeId);
  await frank.createArtworkVersion(frank.creativeId, 1, "art.png");
  const { data: version } = await admin
    .from("creative_versions")
    .select("id")
    .eq("creative_id", frank.creativeId)
    .order("version_no", { ascending: false })
    .limit(1)
    .single();
  // The AI's answer seeded, never asked for here.
  await page.route("**/api/ai/check-creative", (route) =>
    route.fulfill({
      json: {
        findings: [
          { tone: "ok", title: "Image 1", body: "Matches." },
          { tone: "warn", title: "Image 2", body: "The artwork says BOOK A CALL TODAY; it should say Book a free call now." },
          { tone: "warn", title: "Image 3", body: "The artwork says HELLO; it should say Hi." },
        ],
      },
    }),
  );
  await frank.loginAsStaff(page);
  await openChecks(page, frank.creativeId);
  await page.getByRole("button", { name: "Check Creative" }).click();
  const box = page.getByRole("region", { name: "Check Creative findings" });
  await expect(box).toContainText("2 to look at; Image 1 matches");
  const add = page.getByRole("button", { name: "Add To Comments" });
  await expect(add).toBeDisabled();

  await box.getByRole("button", { name: "Acknowledge: Image 2" }).click();
  await expect(box.getByRole("button", { name: "Acknowledge: Image 2" })).toHaveAttribute("aria-pressed", "true");
  await box.getByRole("button", { name: "Ignore: Image 3" }).click();
  await expect(box).not.toContainText("HELLO");
  // Filled in a box under the result, to edit before posting (direct
  // instruction); Private unless switched.
  await add.click();
  const draft = page.getByRole("textbox", { name: "Comment to add" });
  await expect(draft).toHaveValue(
    "Check Creative: 1 thing to fix on the artwork.\n\nImage 2: The artwork says BOOK A CALL TODAY; it should say Book a free call now.",
  );
  await draft.pressSequentially(" Please fix.");
  await page.locator(".checkcmt").getByRole("button", { name: "Post" }).click();
  await expect(page.getByText("Added to the comments, for your team only.")).toBeVisible();
  await expect(box.getByText("In comments")).toBeVisible();

  const { data: rows } = await admin
    .from("comments")
    .select("body, visibility, creative_version_id, parent_id")
    .eq("creative_id", frank.creativeId);
  expect(rows).toHaveLength(1);
  expect(rows![0].visibility).toBe("private");
  expect(rows![0].creative_version_id).toBe(version!.id);
  expect(rows![0].parent_id).toBeNull();
  expect(rows![0].body).toBe(
    "Check Creative: 1 thing to fix on the artwork.\n\nImage 2: The artwork says BOOK A CALL TODAY; it should say Book a free call now. Please fix.",
  );

  // On the post's comments for the team, and not for the client.
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".cmt", { hasText: "BOOK A CALL TODAY" })).toBeVisible();
  const ctx = await browser.newContext();
  const cp = await ctx.newPage();
  await frank.loginAsClient(cp);
  await cp.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(cp.locator(".cmts")).toBeVisible({ timeout: 20_000 });
  await expect(cp.getByText("BOOK A CALL TODAY")).toHaveCount(0);
  await ctx.close();
});

// A post that is one video (direct instruction, 3 Dec 2026): the browser
// takes a frame every 2 seconds, leaving out repeats, and sends them with
// either check; Text on Image isn't needed for Frank's view of it.
async function videoPost(frank: { agencyId: string; creativeId: string; staffEmail: string }, file: Buffer | null) {
  const { data: staff } = await admin.from("users").select("id").eq("email", frank.staffEmail).single();
  const key = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-reel.mp4`;
  // Storage takes MP4, not WebM; the browser reads the file for what it is.
  if (file) expect((await admin.storage.from("assets").upload(key, file, { contentType: "video/mp4" })).error).toBeNull();
  const { data: asset } = await admin
    .from("assets")
    .insert({ agency_id: frank.agencyId, storage_key: key, filename: "reel.mp4", mime_type: "video/mp4", bytes: file?.length ?? 1, created_by: staff!.id })
    .select("id")
    .single();
  await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset!.id, created_by: staff!.id });
  await admin.from("creatives").update({ format: "ig_reel", formats: ["ig_reel"], slide_text: [] }).eq("id", frank.creativeId);
  return key;
}

test("a video's check sends its frames, a repeat left out, with no Text on Image needed", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  // 5 seconds, recorded in the browser: one card for 3.5 seconds, then
  // another, so the frame at 2 seconds repeats the first.
  const b64: string = await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 180;
    c.height = 320;
    const ctx = c.getContext("2d")!;
    const rec = new MediaRecorder(c.captureStream(15), { mimeType: "video/webm" });
    const chunks: Blob[] = [];
    rec.ondataavailable = (e) => chunks.push(e.data);
    const start = performance.now();
    rec.start(250);
    await new Promise<void>((resolve) => {
      const tick = () => {
        const s = (performance.now() - start) / 1000;
        ctx.fillStyle = s < 3.5 ? "#1d4ed8" : "#b91c1c";
        ctx.fillRect(0, 0, 180, 320);
        ctx.fillStyle = "#fff";
        ctx.font = "bold 18px sans-serif";
        ctx.fillText(s < 3.5 ? "Slow mornings?" : "Book now", 20, 160);
        if (s < 5.3) requestAnimationFrame(tick);
        else resolve();
      };
      tick();
    });
    rec.stop();
    await new Promise((r) => (rec.onstop = r));
    const bytes = new Uint8Array(await new Blob(chunks).arrayBuffer());
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  });
  const key = await videoPost(frank, Buffer.from(b64, "base64"));

  // The AI's answer seeded, never asked for here.
  let sent: { frames?: { t: number; data: string }[]; duration?: number } = {};
  await page.route("**/api/ai/check-creative", (route) => {
    sent = JSON.parse(route.request().postData() ?? "{}");
    return route.fulfill({
      json: {
        findings: [
          { tone: "ok", title: "Hook", body: "Opens on a question." },
          { tone: "warn", title: "Call To Action", body: "Book now is only on screen for a moment." },
        ],
        video: { frames: 2, thumbnail: false },
      },
    });
  });
  await openChecks(page, frank.creativeId);
  await expect(page.getByText("Write the Text on Image on the Production tab first")).toHaveCount(0);
  await page.getByRole("button", { name: "Check Creative" }).click();
  const box = page.getByRole("region", { name: "Check Creative findings" });
  await expect(box).toContainText("1 to look at; Hook looks right", { timeout: 30_000 });
  await expect(page.getByText("Checked 2 frames of the latest video. Frank can't hear the sound, so it went by the VO script.")).toBeVisible();
  // Taken at 0, 2, 4 and the end; 2 repeats 0 and the end repeats 4, so
  // two frames go, as JPEGs.
  expect(sent.frames?.map((f) => f.t)).toEqual([0, 4]);
  expect(sent.duration).toBeGreaterThan(5);
  for (const f of sent.frames ?? []) expect(Buffer.from(f.data, "base64").subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));

  await box.getByRole("button", { name: "Acknowledge: Call To Action" }).click();
  await page.getByRole("button", { name: "Add To Comments" }).click();
  await expect(page.getByRole("textbox", { name: "Comment to add" })).toHaveValue(
    "Check Creative: 1 thing to fix in the video.\n\nCall To Action: Book now is only on screen for a moment.",
  );
  await admin.storage.from("assets").remove([key]);
});

test("a video check with no frames is refused before any AI call, for both checks", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await videoPost(frank, null);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/dashboard`);
  for (const endpoint of ["check-creative", "check-design"]) {
    const res = await page.request.post(`${APP_URL}/api/ai/${endpoint}`, {
      data: { creativeId: frank.creativeId, frames: [{ t: 0, data: Buffer.from("not an image").toString("base64") }] },
    });
    expect(res.status()).toBe(400);
    expect((await res.json()).error).toBe("Frank couldn't read any frames from this video. Try the check again.");
  }
  expect(await usage(frank.agencyId)).toBe(0);
});
