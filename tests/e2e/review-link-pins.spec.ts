import { createClient } from "@supabase/supabase-js";
import { test, expect } from "./fixtures";

// Pins and areas on the review link (phase184, decided directly: for the
// team and the client's people both), on a computer as on the post's page:
// Pin or Area in the comment box, placed on the artwork, then the comment.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anon = () => createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

test.use({ viewport: { width: 1440, height: 900 } });

// A real picture, so the link has artwork to show (the fixture's own
// version has no file behind it).
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);
async function artwork(frank: { agencyId: string; creativeId: string; staffEmail: string }) {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-art.png`;
  const up = await admin.storage.from("assets").upload(path, PNG, { contentType: "image/png" });
  if (up.error) throw up.error;
  const { data: asset, error } = await admin
    .from("assets")
    .insert({ agency_id: frank.agencyId, storage_key: path, filename: "art.png", mime_type: "image/png", bytes: PNG.length, created_by: staffId })
    .select("id")
    .single();
  if (error) throw error;
  const { data: version, error: vError } = await admin
    .from("creative_versions")
    .insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset.id, created_by: staffId })
    .select("id")
    .single();
  if (vError) throw vError;
  return { path, versionId: version.id as string };
}

test("a client places a pin and an area on the link; each is saved where it was placed, numbered, and drawn", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const { path, versionId } = await artwork(frank);
  await frank.createClientContact("Priya Client", "priya@example.com");
  const token = await frank.createSharedLink();
  await page.goto(`/review/${token}`);
  await page.locator("select").first().selectOption({ label: "Priya Client" }, { timeout: 20_000 });

  const art = page.locator(".dk-card .ig-frame");
  let box = (await art.boundingBox())!;
  // A pin a quarter of the way across and down.
  await page.getByRole("button", { name: "Pin comment" }).click();
  await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.25);
  await expect(page.locator(".dk-side .cdraft")).toContainText("Pin 1");
  await expect(art.locator(".annot-pin")).toHaveText("1");
  await page.locator(".dk-side textarea").fill("Move the logo here.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.locator(".dk-side .cdraft")).toHaveCount(0);

  const saved = async (body: string) =>
    (await admin.from("comments").select("anchor, creative_version_id, guest_name").eq("creative_id", frank.creativeId).eq("body", body).maybeSingle()).data;
  await expect.poll(() => saved("Move the logo here."), { timeout: 15_000 }).not.toBeNull();
  const pin = (await saved("Move the logo here."))!;
  expect(pin.creative_version_id).toBe(versionId);
  expect(pin.guest_name).toBe("Priya Client");
  expect(pin.anchor.type).toBe("pin");
  expect(pin.anchor.n).toBe(1);
  expect(Math.abs(pin.anchor.x - 0.25)).toBeLessThan(0.02);
  expect(Math.abs(pin.anchor.y - 0.25)).toBeLessThan(0.02);

  // An area, dragged from the middle to three quarters (measured again:
  // posting moves the phone's scroll).
  await page.getByRole("button", { name: "Area comment" }).click();
  await art.scrollIntoViewIfNeeded();
  box = (await art.boundingBox())!;
  await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.6);
  await page.mouse.move(box.x + box.width * 0.75, box.y + box.height * 0.75);
  await page.mouse.up();
  await expect(page.locator(".dk-side .cdraft")).toContainText("Area 2");
  await page.locator(".dk-side textarea").fill("This area is too busy.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect.poll(() => saved("This area is too busy."), { timeout: 15_000 }).not.toBeNull();
  const area = (await saved("This area is too busy."))!;
  expect(area.anchor.type).toBe("region");
  expect(area.anchor.n).toBe(2);
  expect(Math.abs(area.anchor.w - 0.25)).toBeLessThan(0.02);
  expect(Math.abs(area.anchor.h - 0.25)).toBeLessThan(0.02);

  // After a reload, both drawn, and each comment's badge picks its own out.
  await page.reload();
  await expect(art.locator(".annot-pin")).toHaveText("1", { timeout: 20_000 });
  await expect(art.locator(".annot-region .annot-n")).toHaveText("2");
  await page.locator(".dk-cmts").getByRole("button", { name: "Show Area 2" }).click();
  await expect(art.locator(".annot-region")).toHaveClass(/act/);

  // The database checks the mark itself: outside the artwork is refused.
  const res = await anon().rpc("submit_shared_comment", {
    p_token: token,
    p_passcode: null,
    p_creative_id: frank.creativeId,
    p_body: "Off the edge.",
    p_guest_name: "Priya Client",
    p_guest_email: "priya@example.com",
    p_mark: { type: "pin", x: 1.5, y: 0.5 },
  });
  expect(res.data).toEqual({ status: "bad_mark" });
  await admin.storage.from("assets").remove([path]);
});

test("the team places a Private pin from the link; the client doesn't see it", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const { path, versionId } = await artwork(frank);
  const token = await frank.createSharedLink();
  await frank.loginAsStaff(page);
  await page.goto(`/review/${token}`);
  const art = page.locator(".dk-card .ig-frame");
  const team = page.locator(".rv-team");
  await expect(team.getByRole("button", { name: "Pin comment" })).toBeEnabled({ timeout: 20_000 });
  const box = (await art.boundingBox())!;
  await team.getByRole("button", { name: "Pin comment" }).click();
  await page.mouse.click(box.x + box.width * 0.4, box.y + box.height * 0.6);
  await expect(team.locator(".cdraft")).toContainText("Pin 1");
  await team.locator("textarea").fill("Team only: tighten the crop.");
  await team.getByRole("checkbox", { name: "Private" }).check();
  await team.getByRole("button", { name: "Post", exact: true }).click();
  await expect(art.locator(".annot-pin")).toHaveText("1", { timeout: 15_000 });

  const read = async () =>
    (
      await admin
        .from("comments")
        .select("anchor, visibility, creative_version_id")
        .eq("creative_id", frank.creativeId)
        .eq("body", "Team only: tighten the crop.")
        .maybeSingle()
    ).data;
  await expect.poll(read, { timeout: 15_000 }).not.toBeNull();
  const c = await read();
  expect(c!.visibility).toBe("private");
  expect(c!.creative_version_id).toBe(versionId);
  expect(c!.anchor.type).toBe("pin");
  expect(Math.abs(c!.anchor.x - 0.4)).toBeLessThan(0.02);

  // A guest on the same link sees no pin.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const guest = await ctx.newPage();
  await guest.goto(`/review/${token}`);
  await expect(guest.locator(".dk-card .ig-frame")).toBeVisible({ timeout: 20_000 });
  await expect(guest.locator(".dk-card .annot-pin")).toHaveCount(0);
  await ctx.close();
  await admin.storage.from("assets").remove([path]);
});

// On a phone, Pin and Area sit clear of the comment box, on the link as on
// the post (reported directly, 7 Dec 2026: the link's row touched it), for
// the team and for a guest.
test("on a phone the link's Pin and Area row stands clear of the comment box", async ({ page, frank }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await artwork(frank);
  await frank.createClientContact("Priya Client", "priya@example.com");
  const token = await frank.createSharedLink();
  const gap = async () => {
    const pin = page.getByRole("button", { name: "Pin comment" }).last();
    await expect(pin).toBeAttached({ timeout: 5_000 });
    await pin.scrollIntoViewIfNeeded();
    // The row to the first comment box after it.
    return pin.evaluate((el) => {
      const row = el.closest(".cmt-tools")!;
      const box = [...document.querySelectorAll("textarea")].find((t) => row.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING)!;
      return box.getBoundingClientRect().top - el.getBoundingClientRect().bottom;
    });
  };
  // Measured once the box has settled (signing in redraws it).
  const clear = () => expect(async () => expect(await gap()).toBeGreaterThanOrEqual(8)).toPass({ timeout: 20_000 });
  await page.goto(`/review/${token}`);
  await page.getByRole("button", { name: "Go to comments" }).click({ timeout: 20_000 });
  await page.locator("select").first().selectOption({ label: "Priya Client" });
  await clear();
  await frank.loginAsStaff(page);
  await page.goto(`/review/${token}`);
  await clear();
});

// Twice the size they were, glowing until their comment's resolved (direct
// instruction, 8 Dec 2026), on the post's page and the link alike.
test("a pin or area glows until its comment's resolved", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const { versionId } = await artwork(frank);
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const me = (await staff.auth.getUser()).data.user!.id;
  const mk = async (body: string, anchor: object) =>
    (await staff.from("comments").insert({ agency_id: frank.agencyId, creative_id: frank.creativeId, creative_version_id: versionId, body, visibility: "public", anchor, author_id: me }).select("id").single()).data!.id as string;
  await mk("Open pin", { type: "pin", x: 0.3, y: 0.3, n: 1 });
  const done = await mk("Done pin", { type: "pin", x: 0.7, y: 0.3, n: 2 });
  await mk("Open area", { type: "region", x: 0.2, y: 0.6, w: 0.3, h: 0.2, n: 3 });
  await admin.from("comments").update({ resolved_at: new Date().toISOString() }).eq("id", done);
  const glows = (sel: string) => page.locator(sel).evaluateAll((els) => els.map((e) => [e.textContent?.trim(), getComputedStyle(e).animationName]));

  await page.setViewportSize({ width: 390, height: 844 });
  await frank.loginAsStaff(page);
  await page.goto(`/creatives/${frank.creativeId}`);
  await expect(page.locator(".annot-pin")).toHaveCount(2, { timeout: 20_000 });
  await expect.poll(() => glows(".annot-pin")).toEqual([["1", "annot-glow"], ["2", "none"]]);
  await expect.poll(() => glows(".annot-region .annot-n")).toEqual([["3", "annot-glow"]]);
  expect(await page.locator(".annot-pin").first().evaluate((e) => e.getBoundingClientRect().width)).toBe(48);
  // Outward only (direct instruction, 8 Dec 2026): while it's still seen, the
  // ring never shrinks; it restarts in the middle only once faded out.
  const ring: { spread: number; alpha: number }[] = [];
  for (let i = 0; i < 30; i++) {
    ring.push(
      await page.locator(".annot-pin").first().evaluate((e) => {
        const m = getComputedStyle(e).boxShadow.match(/rgba\(0, 123, 255, ([\d.]+)\) 0px 0px 0px ([\d.]+)px/);
        return { spread: m ? +m[2] : 0, alpha: m ? +m[1] : 0 };
      }),
    );
    await page.waitForTimeout(80);
  }
  for (let i = 1; i < ring.length; i++) {
    if (ring[i].spread < ring[i - 1].spread) expect(ring[i - 1].alpha).toBeLessThan(0.05);
  }

  const token = await frank.createSharedLink();
  await page.goto(`/review/${token}`);
  await expect(page.locator(".annot-pin")).toHaveCount(2, { timeout: 20_000 });
  await expect.poll(() => glows(".annot-pin")).toEqual([["1", "annot-glow"], ["2", "none"]]);
});

// One click on a comment picks its pin (reported directly, 8 Dec 2026: it
// took two): anywhere on the comment, not only its badge, on the post's
// page and the link; on a phone the artwork comes into view, the pin in it.
for (const where of ["post", "link"] as const)
  for (const width of [1440, 390])
    test(`one click on a comment picks its pin: ${where}, ${width}px`, async ({ page, frank }) => {
      test.setTimeout(90_000);
      const { versionId } = await artwork(frank);
      const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
      await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
      const me = (await staff.auth.getUser()).data.user!.id;
      for (const [n, x] of [[1, 0.3], [2, 0.7]] as const)
        await staff.from("comments").insert({ agency_id: frank.agencyId, creative_id: frank.creativeId, creative_version_id: versionId, body: `Pin comment ${n}`, visibility: "public", anchor: { type: "pin", x, y: 0.4, n }, author_id: me });
      await page.setViewportSize({ width, height: width > 900 ? 900 : 844 });
      if (where === "post") {
        await frank.loginAsStaff(page);
        await page.goto(`/creatives/${frank.creativeId}`);
      } else await page.goto(`/review/${await frank.createSharedLink()}`);
      await expect(page.locator(".annot-pin")).toHaveCount(2, { timeout: 20_000 });
      const comment = page.locator(".cmt, .m-cmt", { hasText: "Pin comment 2" }).last();
      await comment.scrollIntoViewIfNeeded();
      // Its name, not its Pin 2 badge.
      await comment.locator(".cmt-h, .ch").first().click();
      const pin = page.locator(".annot-pin.act");
      await expect(pin).toHaveText("2");
      await expect(pin).toBeInViewport();
    });
