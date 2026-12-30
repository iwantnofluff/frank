import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL, type Frank, PHONE_VIEWPORT } from "./fixtures";

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function picture(page: Page, colour: string, name: string) {
  const b64 = await page.evaluate((c) => {
    const cv = document.createElement("canvas");
    cv.width = 400;
    cv.height = 500;
    const g = cv.getContext("2d")!;
    g.fillStyle = c;
    g.fillRect(0, 0, 400, 500);
    return cv.toDataURL("image/png").split(",")[1];
  }, colour);
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

async function shape(page: Page, colour: string, w: number, h: number, name: string) {
  const b64 = await page.evaluate(
    ([c, w, h]) => {
      const cv = document.createElement("canvas");
      cv.width = w as number;
      cv.height = h as number;
      const g = cv.getContext("2d")!;
      g.fillStyle = c as string;
      g.fillRect(0, 0, cv.width, cv.height);
      return cv.toDataURL("image/png").split(",")[1];
    },
    [colour, w, h] as const,
  );
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

// A 1×1 PNG, enough for a slide to render and take pins.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkaPhfDwAEhgGAj4c+ZQAAAABJRU5ErkJggg==",
  "base64",
);

// The fixture's post as a 3-slide Instagram Carousel with one version of
// three slides, seeded directly (none of these rows depend on who's
// calling), with real files in storage so each slide renders.
async function seedCarousel(frank: Frank) {
  await admin.from("creatives").update({ formats: ["ig_carousel"], slide_count: 3 }).eq("id", frank.creativeId);
  const { data: staffUser } = await admin.from("users").select("id").eq("email", frank.staffEmail).single();
  const { data: assets } = await admin
    .from("assets")
    .insert(
      [1, 2, 3].map((n) => ({
        agency_id: frank.agencyId,
        storage_key: `${frank.agencyId}/${frank.creativeId}/seed-slide-${n}.png`,
        filename: `slide-${n}.png`,
        mime_type: "image/png",
        bytes: 1,
        created_by: staffUser!.id,
      })),
    )
    .select("id");
  for (const n of [1, 2, 3]) {
    await admin.storage
      .from("assets")
      .upload(`${frank.agencyId}/${frank.creativeId}/seed-slide-${n}.png`, PNG, { contentType: "image/png" });
  }
  const { data: version } = await admin
    .from("creative_versions")
    .insert({ creative_id: frank.creativeId, version_no: 1, asset_id: assets![0].id, created_by: staffUser!.id })
    .select("id")
    .single();
  await admin
    .from("creative_version_slides")
    .insert(assets!.map((a, i) => ({ creative_version_id: version!.id, position: i + 1, asset_id: a.id })));
  return version!.id as string;
}

test("a carousel gets a slide count, and Text on Image one field per slide", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await page.getByRole("button", { name: "New Post", exact: true }).click();
  await page.fill("#nbName", "Carousel Brief E2E");
  await page.fill("#nbDate", "2027-03-12");

  // Not a carousel: no Slides. Text on Image isn't on the Brief any more.
  await expect(page.locator("#nbSlides")).toHaveCount(0);
  await expect(page.locator('[data-focus="imageOnText"] .brow textarea')).toHaveCount(0);

  await page.click("#nbFmt");
  const pop = page.getByRole("dialog", { name: "Formats" });
  await pop.getByRole("checkbox", { name: "Instagram Carousel" }).click();
  await page.keyboard.press("Escape");
  // 2 to 20 for Instagram…
  await expect(page.locator("#nbSlides option")).toHaveCount(19);
  await page.selectOption("#nbSlides", "3");

  // …held to 10 once Meta Carousel Ad is in the mix.
  await page.click("#nbFmt");
  await pop.getByRole("checkbox", { name: "Meta Carousel Ad" }).click();
  await page.keyboard.press("Escape");
  await expect(page.locator("#nbSlides option")).toHaveCount(9);

  await page.click('button:has-text("Create Post")');
  await expect(page.getByRole("tab", { name: "Content" })).toBeEnabled();
  const { data: c } = await admin
    .from("creatives")
    .select("id, slide_count, formats")
    .eq("project_id", frank.projectId)
    .eq("name", "Carousel Brief E2E")
    .single();
  expect(c!.slide_count).toBe(3);
  expect(c!.formats).toEqual(["ig_carousel", "meta_carousel"]);
  // No copy written yet, so no copy version (direct instruction).
  expect((await admin.from("copy_versions").select("id").eq("creative_id", c!.id)).data).toEqual([]);

  // Text on Image is on Production (direct instruction).
  await page.getByRole("tab", { name: "Production" }).click();
  await expect(page.locator('[data-focus="imageOnText"] .brow textarea')).toHaveCount(3);
  // Slide 2 written, slide 1 left blank: positions are kept.
  await page.locator('[data-focus="imageOnText"] .brow textarea').nth(1).fill("Second slide words");
  // Its own Save: on the post, never a copy version (phase57).
  // As V1 (phase120); then it offers Save to V1 or Save as V2, greyed with no change.
  await page.getByRole("button", { name: "Save Text on Image V1" }).click();
  await expect(page.getByText("Saved as V1.")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Save to V1" })).toBeDisabled();
  const { data: saved } = await admin.from("creatives").select("slide_text").eq("id", c!.id).single();
  expect(saved!.slide_text).toEqual(["", "Second slide words"]);
  expect((await admin.from("copy_versions").select("id").eq("creative_id", c!.id)).data).toEqual([]);
  // Saving copy without any is refused by the database too.
  const { error } = await admin.from("copy_versions").insert({ creative_id: c!.id, version_no: 1, fields: { caption: "  " }, source: "upload" });
  expect(error?.message).toContain("needs some copy");
});

test("a Listing Image Set takes up to 9 images, Text on Image for each, and the listing's copy", async ({ page, frank }) => {
  test.setTimeout(60_000);
  // An Amazon format, so in an Other Content project (the format split).
  const other = await frank.createContinuousProject();
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const mem = (await admin.from("memberships").select("id").eq("user_id", staffId).eq("agency_id", frank.agencyId).single()).data!;
  await admin.from("project_access").insert({ membership_id: mem.id, project_id: other });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${other}`);
  await page.waitForSelector(".tblwrap, .empty");
  await page.getByRole("button", { name: "New Asset", exact: true }).click();
  await page.fill("#nbName", "Listing Gallery E2E");
  await page.click("#nbFmt");
  await page.getByRole("dialog", { name: "Formats" }).getByRole("checkbox", { name: "Listing Image Set" }).click();
  await page.keyboard.press("Escape");
  // 2 to 9, an Amazon gallery's main image and eight more (direct instruction).
  await expect(page.locator("#nbSlides option")).toHaveCount(8);
  await page.selectOption("#nbSlides", "3");
  await page.click('button:has-text("Create Asset")');
  await page.getByRole("tab", { name: "Production" }).click();
  await expect(page.locator('[data-focus="imageOnText"] .brow textarea')).toHaveCount(3);
  await page.getByRole("tab", { name: "Content" }).click();
  // The listing's own text, to review with its images.
  const labels = page.locator(".mtabbody .field > label");
  for (const l of ["Title", "Bullet Points", "Description"]) {
    await expect(labels.filter({ hasText: new RegExp(`^${l}$`) })).toHaveCount(1);
  }
  await expect(labels.filter({ hasText: /^Caption$/ })).toHaveCount(0);
});

// One slide's words aren't called Slide 1 (direct instruction, 30 Dec 2026);
// a carousel with one slide written still says which.
test("the Brief and the table name slides only when there's more than one", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const set = (over: Record<string, unknown>) => admin.from("creatives").update({ scheduled_at: new Date().toISOString(), slide_text: ["Big sale this weekend"], ...over }).eq("id", frank.creativeId).throwOnError();
  await set({ format: "ig_feed", formats: ["ig_feed"], slide_count: null });
  await frank.loginAsStaff(page);
  const text = page.locator(".bsec", { hasText: "Text on image" });
  const openBrief = async () => {
    await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
    await page.getByRole("button", { name: "Brief", exact: true }).click();
    await expect(text).toContainText("Big sale this weekend");
  };
  await openBrief();
  await expect(text).not.toContainText("Slide 1");
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const cell = page.locator("td", { hasText: "Big sale this weekend" }).first();
  await expect(cell).toBeVisible({ timeout: 20_000 });
  await expect(cell).not.toContainText("Slide 1");

  await set({ format: "ig_carousel", formats: ["ig_carousel"], slide_count: 3 });
  await openBrief();
  await expect(text).toContainText("Slide 1: Big sale this weekend");
});

test("a multi-image post takes Notes for Designer for each image, on its Brief", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await admin.from("creatives").update({ format: "amz_gallery", formats: ["amz_gallery"], slide_count: 3 }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  // On the Brief, one per slide (direct instruction), more opening as the
  // count goes up.
  await page.getByRole("tab", { name: "Brief" }).click();
  const notes = page.locator('[data-focus="slideNotes"] .brow textarea');
  await expect(notes).toHaveCount(3);
  await page.selectOption("#nbSlides", "4");
  await expect(notes).toHaveCount(4);
  await notes.nth(1).fill("Brighter crop, badge top right");
  // Save saves the rest, and says the notes have a button of their own.
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("The Notes for Designer aren’t saved yet. They have their own Save button.")).toBeVisible();
  await page.getByRole("button", { name: "Save Notes V1" }).click();
  await expect(page.getByText("Saved as V1.")).toBeVisible({ timeout: 15_000 });
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".modal-f").getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  // The team's own (phase112), off the post a Client can read.
  await expect
    .poll(async () => (await admin.from("designer_note_versions").select("version_no, slides").eq("creative_id", frank.creativeId).maybeSingle()).data)
    .toEqual({ version_no: 1, slides: ["", "Brighter crop, badge top right"] });
  await expect
    .poll(async () => (await admin.from("creatives").select("slide_count").eq("id", frank.creativeId).single()).data)
    .toEqual({ slide_count: 4 });
  // Not on the Content tab any more.
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.getByRole("button", { name: "Save Notes for Designer" })).toHaveCount(0);
  // On the post's Brief, by its slide.
  await page.getByRole("button", { name: "Cancel" }).last().click();
  await page.getByRole("button", { name: "Brief", exact: true }).click();
  await expect(page.locator(".bsec", { hasText: "Notes for Designer" })).toContainText("Slide 2: Brighter crop, badge top right");
});

// Direct instruction, 29 Dec 2026: several images on an Other Creative.
test("an Other Creative becomes a Set, keeping its image as the first, and shows each at its own shape", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const other = await frank.createContinuousProject();
  await admin.from("creatives").update({ project_id: other, format: "general", formats: ["general"] }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  const first = await shape(page, "#0f766e", 1600, 2000, "tall.png");
  const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-tall.png`;
  await admin.storage.from("assets").upload(path, first.buffer, { contentType: "image/png" });
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: asset } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: "tall.png", mime_type: "image/png", bytes: first.buffer.length, created_by: staffId }).select("id").single();
  await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: asset!.id, created_by: staffId });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.click("#nbFmt");
  const formats = page.getByRole("dialog", { name: "Formats" });
  await formats.getByRole("checkbox", { name: "Other Creative Set", exact: true }).click();
  // One or the other.
  await expect(formats.getByRole("checkbox", { name: "Other Creative", exact: true })).toHaveAttribute("aria-checked", "false");
  await formats.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("#nbSlides option")).toHaveCount(19);
  await page.selectOption("#nbSlides", "3");
  // No warning that the artwork no longer fits.
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect
    .poll(async () => (await admin.from("creatives").select("format, formats, slide_count, artwork_removed_at").eq("id", frank.creativeId).single()).data)
    .toEqual({ format: "general_set", formats: ["general_set"], slide_count: 3, artwork_removed_at: null });

  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.locator(".cslot")).toHaveCount(3);
  await expect(page.locator(".cslot.filled")).toHaveCount(1);
  const two = [await shape(page, "#b45309", 900, 400, "wide.png"), await shape(page, "#7c3aed", 500, 500, "square.png")];
  const chooser = page.waitForEvent("filechooser");
  await page.locator(".cslot").nth(1).click();
  await (await chooser).setFiles(two);
  await expect(page.locator(".cslot.filled")).toHaveCount(3);
  await page.getByRole("button", { name: "Save Creative V2" }).click();
  await expect(page.getByText("Saved as version 2.")).toBeVisible({ timeout: 30_000 });
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/set-edit.png` });

  const words = await admin.from("copy_versions").insert({ creative_id: frank.creativeId, version_no: 1, fields: { notes: "Three posters for the shop window" }, source: "upload", created_by: staffId });
  expect(words.error).toBeNull();
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const media = page.locator(".tb.board .ig-media");
  for (const [i, ratio] of [400 / 500, 900 / 400, 1].entries()) {
    await expect(media.locator(".car-count")).toHaveText(`${i + 1} / 3`);
    // Whole, not cropped to the first one's shape.
    await expect
      .poll(async () => {
        const b = await media.locator("img").first().boundingBox();
        return b ? Math.abs(b.width / b.height - ratio) : 9;
      })
      .toBeLessThan(0.03);
    // In the middle, once it has slid in.
    await expect
      .poll(async () => {
        const b = (await media.locator("img").first().boundingBox())!;
        const m = (await media.boundingBox())!;
        return Math.abs(b.x + b.width / 2 - (m.x + m.width / 2));
      })
      .toBeLessThan(2.5);
    // Its copy under it, not beside it (it shares a name with the Board).
    const copy = (await page.locator(".tb.board .board-copy").boundingBox())!;
    const box = (await media.boundingBox())!;
    expect(copy.y).toBeGreaterThanOrEqual(box.y + box.height - 1);
    expect(Math.abs(copy.x + copy.width / 2 - (box.x + box.width / 2))).toBeLessThan(3);
    if (process.env.SHOT_DIR) await page.waitForTimeout(600);
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/set-${i + 1}.png` });
    if (i < 2) {
      await media.hover();
      await media.locator(".car-arrow.next").click();
    }
  }
  await page.goto(`${APP_URL}/projects/${other}`);
  await expect(page.locator(".fmtchips", { hasText: "Other Creative Set" }).first()).toBeVisible();
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/set-table.png` });

  // The client's review link, on a computer and a phone.
  const token = `e2e-set-${crypto.randomUUID()}`;
  const link = await admin.from("shared_links").insert({ agency_id: frank.agencyId, project_id: other, creative_id: frank.creativeId, token, scope: "one", requires_passcode: false, can_approve: false, created_by: staffId });
  expect(link.error).toBeNull();
  // An idea, with no date, isn't on a link.
  await admin.from("creatives").update({ due_on: new Date().toISOString().slice(0, 10) }).eq("id", frank.creativeId);
  for (const size of [{ width: 1440, height: 900 }, PHONE_VIEWPORT]) {
    await page.setViewportSize(size);
    await page.goto(`${APP_URL}/review/${token}`);
    const shown = page.locator(".ig-media:visible").first();
    await expect(shown.locator(".car-count")).toHaveText("1 / 3", { timeout: 20_000 });
    await shown.locator(".car-arrow.next").click();
    await expect(shown.locator(".car-count")).toHaveText("2 / 3");
    await expect
      .poll(async () => {
        const b = await shown.locator("img").first().boundingBox();
        return b ? Math.abs(b.width / b.height - 900 / 400) : 9;
      })
      .toBeLessThan(0.05);
    if (process.env.SHOT_DIR) await page.waitForTimeout(600);
    // As large as fits whole on the iPad, as on the post's page.
    if (size.width === 1440) {
      const fits = async () => {
        const b = (await shown.locator("img").first().boundingBox())!;
        const m = (await shown.boundingBox())!;
        return Math.max(Math.min(Math.abs(b.width - m.width), Math.abs(b.height - m.height)), b.height - m.height, b.width - m.width);
      };
      await expect.poll(fits).toBeLessThan(2.5);
      await shown.locator(".car-arrow.prev").click();
      await expect(shown.locator(".car-count")).toHaveText("1 / 3");
      await expect.poll(fits).toBeLessThan(2.5);
    }
    await expect(page.locator(".board-copy:visible")).toHaveText("Three posters for the shop window");
    if (process.env.SHOT_DIR) await page.locator(".board-copy:visible").scrollIntoViewIfNeeded();
    if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/set-link-${size.width}.png` });
  }
});

// Reported directly, 29 Dec 2026: the iPad was on its side for a moment
// between two upright slides, and the picture sat below the middle.
for (const where of ["the post's page", "a review link"] as const) {
  test(`an upright set stays upright from slide to slide, the picture in the middle, on ${where}`, async ({ page, frank }) => {
    test.setTimeout(90_000);
    await frank.loginAsStaff(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
    const ids: string[] = [];
    for (const [i, colour] of ["#0f766e", "#b45309", "#7c3aed"].entries()) {
      const pic = await shape(page, colour, 800, 1000, `${i + 1}.png`);
      const path = `${frank.agencyId}/${frank.creativeId}/${crypto.randomUUID()}-${i + 1}.png`;
      await admin.storage.from("assets").upload(path, pic.buffer, { contentType: "image/png" });
      const { data } = await admin.from("assets").insert({ agency_id: frank.agencyId, storage_key: path, filename: pic.name, mime_type: "image/png", bytes: pic.buffer.length, created_by: staffId }).select("id").single();
      ids.push(data!.id);
    }
    const { data: v } = await admin.from("creative_versions").insert({ creative_id: frank.creativeId, version_no: 1, asset_id: ids[0], created_by: staffId }).select("id").single();
    const put = await admin.from("creative_version_slides").insert(ids.map((asset_id, i) => ({ creative_version_id: v!.id, position: i + 1, asset_id })));
    expect(put.error).toBeNull();
    await admin.from("creatives").update({ format: "general_set", formats: ["general_set"], slide_count: 3 }).eq("id", frank.creativeId);
    const to = where === "a review link" ? `/review/${await frank.createSharedLink()}` : `/creatives/${frank.creativeId}`;

    // Every picture slow to come, and each moment an iPad is seen on its side.
    await page.route(/\/storage\/v1\/object\/sign\/assets\/.*\.png/, async (route) => {
      if (route.request().method() === "GET") await new Promise((r) => setTimeout(r, 700));
      await route.continue().catch(() => {});
    });
    await page.addInitScript(() => {
      const w = window as unknown as { onSide: number; seen: number };
      w.onSide = 0;
      w.seen = 0;
      const look = () => {
        const f = document.querySelector(".phoneframe.tablet");
        if (f && getComputedStyle(f).visibility === "visible") {
          w.seen++;
          if (!f.classList.contains("portrait")) w.onSide++;
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto(`${APP_URL}${to}`);
    const media = page.locator(".tb.board .ig-media");
    for (const n of [1, 2, 3]) {
      await expect(media.locator(".car-count")).toHaveText(`${n} / 3`, { timeout: 20_000 });
      await expect.poll(() => media.locator("img").evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(800);
      await expect
        .poll(async () => {
          const s = (await page.locator(".pf-screen").boundingBox())!;
          const b = (await media.locator("img").boundingBox())!;
          return Math.abs(b.y - s.y - (s.y + s.height - b.y - b.height));
        })
        // The scaled frame rounds to whole pixels.
        .toBeLessThan(2.5);
      if (process.env.SHOT_DIR && n === 2) await page.waitForTimeout(500);
      if (process.env.SHOT_DIR && n === 2) await page.screenshot({ path: `${process.env.SHOT_DIR}/upright-${where === "a review link" ? "link" : "post"}.png` });
      if (n < 3) await media.locator(".car-arrow.next").click();
    }
    const { onSide, seen } = await page.evaluate(() => {
      const w = window as unknown as { onSide: number; seen: number };
      return { onSide: w.onSide, seen: w.seen };
    });
    expect(seen).toBeGreaterThan(10);
    expect(onSide).toBe(0);
  });
}

test("carousel artwork is saved as a set, and replacing one slide keeps the rest", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ formats: ["ig_carousel"], slide_count: 3 }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: /^Upload (Video|Creative|Creatives)$/ }).click();

  await expect(page.locator(".cslot")).toHaveCount(3);
  await page
    .locator('input[aria-label="Slide files"]')
    .setInputFiles([
      await picture(page, "#0f766e", "one.png"),
      await picture(page, "#b45309", "two.png"),
      await picture(page, "#7c3aed", "three.png"),
    ]);
  await expect(page.locator(".cslot.filled")).toHaveCount(3);
  await page.getByRole("button", { name: "Save Creative V1" }).click();
  await expect(page.getByText("Saved as version 1.")).toBeVisible({ timeout: 30_000 });

  const slidesOf = async (versionNo: number) => {
    const { data } = await admin
      .from("creative_versions")
      .select("asset_id, slides:creative_version_slides(position, asset_id)")
      .eq("creative_id", frank.creativeId)
      .eq("version_no", versionNo)
      .single();
    const slides = [...(data!.slides as { position: number; asset_id: string }[])].sort((a, b) => a.position - b.position);
    return { first: data!.asset_id as string, slides };
  };
  const v1 = await slidesOf(1);
  expect(v1.slides.map((s) => s.position)).toEqual([1, 2, 3]);
  expect(v1.first).toBe(v1.slides[0].asset_id);

  // Replace slide 2 only.
  await page.locator(".cslot").nth(1).hover();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Replace slide 2" }).click();
  await (await chooser).setFiles(await picture(page, "#1d4ed8", "two-b.png"));
  await page.getByRole("button", { name: "Save Creative V2" }).click();
  await expect(page.getByText("Saved as version 2.")).toBeVisible({ timeout: 30_000 });
  const v2 = await slidesOf(2);
  expect(v2.slides[0].asset_id).toBe(v1.slides[0].asset_id);
  expect(v2.slides[1].asset_id).not.toBe(v1.slides[1].asset_id);
  expect(v2.slides[2].asset_id).toBe(v1.slides[2].asset_id);
});

test("the post page moves between slides, and pins stay on their own slide", async ({ page, frank }) => {
  test.setTimeout(60_000);
  const versionId = await seedCarousel(frank);
  // A pin on slide 2, written the way the app writes one.
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: me } = await staff.auth.getUser();
  await staff.from("comments").insert({
    creative_id: frank.creativeId,
    author_id: me.user!.id,
    body: "Pin on the second slide",
    visibility: "public",
    creative_version_id: versionId,
    anchor: { type: "pin", x: 0.5, y: 0.5, n: 1, slide: 2 },
  });

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const media = page.locator(".ig-media");
  await expect(media.locator(".car-count")).toHaveText("1 / 3");
  // An arrow with nowhere to go is hidden.
  await expect(media.locator(".car-arrow.prev")).toBeHidden();
  await expect(media.locator("img")).toBeVisible();
  await expect(media.locator(".annot-pin")).toHaveCount(0);

  await media.getByRole("button", { name: "Next slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("2 / 3");
  await expect(media.locator(".annot-pin")).toHaveCount(1);
  await media.getByRole("button", { name: "Next slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("3 / 3");
  await expect(media.locator(".annot-pin")).toHaveCount(0);
  await expect(media.locator(".car-arrow.next")).toBeHidden();

  // Picking the pinned comment goes to its slide.
  await page.getByText("Pin on the second slide").click();
  await expect(media.locator(".car-count")).toHaveText("2 / 3");
});

test("the review link moves between a carousel's slides", async ({ page, frank }) => {
  await seedCarousel(frank);
  const token = await frank.createSharedLink();
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto(`${APP_URL}/review/${token}`);
  const phone = page.locator(".phone .ig-media");
  await expect(phone.locator(".car-count")).toHaveText("1 / 3", { timeout: 15_000 });
  await phone.getByRole("button", { name: "Next slide" }).click();
  await expect(phone.locator(".car-count")).toHaveText("2 / 3");
});

// A sideways swipe on a touch screen, over the slide's image.
async function swipe(page: Page, selector: string, dx: number) {
  await page.locator(selector).evaluate((el, dx) => {
    const r = el.getBoundingClientRect();
    const x = r.left + r.width / 2;
    const y = r.top + r.height / 2;
    const at = (cx: number) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: y });
    el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [at(x)], changedTouches: [at(x)] }));
    el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, touches: [at(x + dx)], changedTouches: [at(x + dx)] }));
    el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [at(x + dx)] }));
  }, dx);
}

// Swiping a carousel on a phone (direct instruction, 6 Dec 2026): left for
// the next slide, right for the one before, nowhere past either end, and,
// on a touch screen with Pin, not while one is being placed.
test("on a phone a carousel's slides swipe, on the post page and a review link", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await seedCarousel(frank);
  await page.setViewportSize(PHONE_VIEWPORT);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const count = page.locator(".ig-media .car-count");
  await expect(count).toHaveText("1 / 3", { timeout: 20_000 });
  const img = ".ig-media img";
  // Once the page is working: an arrow there and back.
  await page.locator(".ig-media").getByRole("button", { name: "Next slide" }).click();
  await expect(count).toHaveText("2 / 3");
  await page.locator(".ig-media").getByRole("button", { name: "Previous slide" }).click();
  await expect(count).toHaveText("1 / 3");
  await swipe(page, img, 120);
  await expect(count).toHaveText("1 / 3");
  await swipe(page, img, -120);
  await expect(count).toHaveText("2 / 3");
  await swipe(page, img, -120);
  await expect(count).toHaveText("3 / 3");
  await swipe(page, img, -120);
  await expect(count).toHaveText("3 / 3");
  await swipe(page, img, 120);
  await expect(count).toHaveText("2 / 3");
  // A nudge isn't a swipe.
  await swipe(page, img, -20);
  await expect(count).toHaveText("2 / 3");
  // A touch screen big enough for Pin (a phone has none): while placing
  // one, the thumb is after the slide, not the next one.
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole("button", { name: "Pin comment" }).filter({ visible: true }).click();
  await expect(page.locator(".annot-layer.active")).toHaveCount(1);
  await swipe(page, img, -120);
  await expect(count).toHaveText("2 / 3");
  await page.setViewportSize(PHONE_VIEWPORT);

  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  const onLink = page.locator(".phone .ig-media .car-count");
  await expect(onLink).toHaveText("1 / 3", { timeout: 15_000 });
  await page.locator(".phone .ig-media").getByRole("button", { name: "Next slide" }).click();
  await page.locator(".phone .ig-media").getByRole("button", { name: "Previous slide" }).click();
  await expect(onLink).toHaveText("1 / 3");
  await swipe(page, ".phone .ig-media img", -120);
  await expect(onLink).toHaveText("2 / 3");
  await swipe(page, ".phone .ig-media img", 120);
  await expect(onLink).toHaveText("1 / 3");
});

test("every slide can be removed and saved, leaving the post with no artwork", async ({ page, frank }) => {
  test.setTimeout(60_000);
  await seedCarousel(frank);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  // The post's own Edit, not a comment's (comments have one too).
  await page.locator(".btn.primary", { hasText: /^Edit$/ }).click();
  await expect(page.locator(".cslot.filled")).toHaveCount(3);
  for (const n of [1, 2, 3]) {
    await page.locator(".cslot").nth(n - 1).hover();
    await page.getByRole("button", { name: `Remove slide ${n}` }).click();
  }
  await expect(page.locator(".cslot.filled")).toHaveCount(0);
  await page.getByRole("button", { name: "Save Creative V2" }).click();
  await expect(page.getByText("Saved as version 2.")).toBeVisible({ timeout: 30_000 });
  // V1 is still there to go back to, after the new V2.
  await expect(page.locator(".vcard-l")).toHaveText(["V3 · New", "V2 · Latest", /^V1 · /]);

  const { data: v2 } = await admin
    .from("creative_versions")
    .select("asset_id, slides:creative_version_slides(id)")
    .eq("creative_id", frank.creativeId)
    .eq("version_no", 2)
    .single();
  expect(v2!.asset_id).toBeNull();
  expect(v2!.slides).toEqual([]);

  await page.getByRole("button", { name: "Save and Close" }).click();
  await expect(page.locator(".scrim")).toHaveCount(0);
  // Still a 3-slide carousel, now with nothing on any slide.
  await expect(page.locator(".awaiting", { hasText: "No artwork yet" })).toBeVisible();
  await expect(page.locator(".ig-media .car-count")).toHaveText("1 / 3");
  await expect(page.locator(".ig-media")).toContainText("Slide 1 has no artwork yet.");

  // The review link agrees, rather than falling back to V1.
  const token = await frank.createSharedLink();
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto(`${APP_URL}/review/${token}`);
  await expect(page.locator(".phone .ig-noart")).toContainText("No artwork yet", { timeout: 15_000 });
});

test("a signed-in client sees every slide, not just the first", async ({ page, frank }) => {
  await seedCarousel(frank);
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await client.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const { data } = await client
    .from("creative_versions")
    .select("slides:creative_version_slides(position, asset:assets(id))")
    .eq("creative_id", frank.creativeId)
    .single();
  expect((data!.slides as { asset: unknown }[]).every((s) => s.asset)).toBe(true);

  await frank.loginAsClient(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const media = page.locator(".ig-media");
  await expect(media.locator(".car-count")).toHaveText("1 / 3");
  await media.getByRole("button", { name: "Next slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("2 / 3");
  await expect(media.locator("img")).toBeVisible();
});

test("an empty slide still counts: arrows show, and it says it has no artwork yet", async ({ page, frank }) => {
  const versionId = await seedCarousel(frank);
  // Keep only slide 2 of a 2-slide carousel (the case found on live).
  await admin.from("creatives").update({ slide_count: 2 }).eq("id", frank.creativeId);
  await admin.from("creative_version_slides").delete().eq("creative_version_id", versionId).neq("position", 2);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const media = page.locator(".ig-media");
  await expect(media.locator(".car-count")).toHaveText("1 / 2");
  await expect(media).toContainText("Slide 1 has no artwork yet.");
  await media.getByRole("button", { name: "Next slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("2 / 2");
  await expect(media.locator("img")).toBeVisible();

  const token = await frank.createSharedLink();
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto(`${APP_URL}/review/${token}`);
  const phone = page.locator(".phone .ig-media");
  await expect(phone.locator(".car-count")).toHaveText("1 / 2", { timeout: 15_000 });
  await expect(phone).toContainText("Slide 1 has no artwork yet.");
});

test("extra images fill earlier empty slides, and any that don't fit are named", async ({ page, frank }) => {
  await admin.from("creatives").update({ formats: ["ig_carousel"], slide_count: 2 }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: /^Upload (Video|Creative|Creatives)$/ }).click();

  // Two images picked from slide 2: one there, the other back into slide 1.
  let chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add slide 2" }).click();
  await (await chooser).setFiles([await picture(page, "#0f766e", "a.png"), await picture(page, "#b45309", "b.png")]);
  await expect(page.locator(".cslot.filled")).toHaveCount(2);

  // Three images onto a full 2-slide carousel: two placed, one named as left out.
  await page.getByRole("button", { name: "Discard Changes" }).click();
  chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: "Add slide 1" }).click();
  await (await chooser).setFiles([
    await picture(page, "#0f766e", "a.png"),
    await picture(page, "#b45309", "b.png"),
    await picture(page, "#7c3aed", "c.png"),
  ]);
  await expect(page.locator(".cslot.filled")).toHaveCount(2);
  await expect(page.getByText("This carousel has 2 slides, so 1 file wasn't added.")).toBeVisible();
});

test("a format change the artwork no longer fits warns, and confirming removes all of it", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const versionId = await seedCarousel(frank);
  // A pin with a reply on the artwork, written the way the app writes them.
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: me } = await staff.auth.getUser();
  const { data: pin } = await staff
    .from("comments")
    .insert({
      creative_id: frank.creativeId,
      author_id: me.user!.id,
      body: "Pin on slide one",
      visibility: "public",
      creative_version_id: versionId,
      anchor: { type: "pin", x: 0.5, y: 0.5, n: 1, slide: 1 },
    })
    .select("id")
    .single();
  await staff.from("comments").insert({
    creative_id: frank.creativeId,
    author_id: me.user!.id,
    body: "A reply to the pin",
    visibility: "public",
    parent_id: pin!.id,
  });
  const { data: before } = await admin.from("assets").select("id, storage_key").eq("agency_id", frank.agencyId);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).first().click();
  await page.getByRole("tab", { name: "Brief" }).click();

  // A change that still fits saves without asking: more slides.
  await page.selectOption("#nbSlides", "4");
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.locator(".modal-f").getByRole("button", { name: "Saved", exact: true })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Remove uploaded creatives?" })).toHaveCount(0);

  // Carousel to Reel.
  await page.click("#nbFmt");
  const pop = page.getByRole("dialog", { name: "Formats" });
  await pop.getByRole("checkbox", { name: "Instagram Reel" }).click();
  await pop.getByRole("checkbox", { name: "Instagram Carousel" }).click();
  await page.keyboard.press("Escape");
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  const warning = page.getByRole("dialog", { name: "Remove uploaded creatives?" });
  await expect(warning).toContainText("E2E, changing the format will remove all uploaded creatives");
  await expect(warning).toContainText("Instagram Carousel is a carousel and Instagram Reel is a single piece.");
  await expect(warning).toContainText("Instagram Carousel is an image and Instagram Reel is a video.");
  await expect(warning).toContainText("Instagram Carousel is 3:4 and Instagram Reel is 9:16.");

  // Cancel changes nothing.
  await warning.getByRole("button", { name: "Cancel" }).click();
  const { data: still } = await admin.from("creatives").select("formats").eq("id", frank.creativeId).single();
  expect(still!.formats).toEqual(["ig_carousel"]);
  expect((await admin.from("creative_versions").select("id").eq("creative_id", frank.creativeId)).data).toHaveLength(1);

  // Confirm removes the artwork, then saves the format.
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await warning.getByRole("button", { name: "Change Format and Remove" }).click();
  // Removing every file takes a moment on a slow connection.
  await expect(warning).toHaveCount(0, { timeout: 15_000 });
  await expect(page.locator(".modal-f").getByRole("button", { name: "Saved", exact: true })).toBeVisible({ timeout: 15_000 });
  await expect
    .poll(async () => (await admin.from("creatives").select("formats").eq("id", frank.creativeId).single()).data!.formats)
    .toEqual(["ig_reel"]);
  expect((await admin.from("creative_versions").select("id").eq("creative_id", frank.creativeId)).data).toEqual([]);
  expect((await admin.from("comments").select("id").eq("creative_id", frank.creativeId).in("body", ["Pin on slide one", "A reply to the pin"])).data).toEqual([]);
  const { data: after } = await admin.from("assets").select("id").in("id", before!.map((a) => a.id));
  expect(after).toEqual([]);
  const { data: files } = await admin.storage.from("assets").list(`${frank.agencyId}/${frank.creativeId}`);
  expect((files ?? []).filter((f) => f.name.startsWith("seed-slide-"))).toEqual([]);

  // The Content tab is back to an empty upload.
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.getByRole("button", { name: "Add New Version" })).toBeVisible();
});

test("the database refuses to remove artwork for a client", async ({ frank }) => {
  await seedCarousel(frank);
  const client = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  await client.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const { error } = await client.rpc("delete_creative_artwork", { p_creative_id: frank.creativeId });
  expect(error?.message).toContain("not permitted");
  expect((await admin.from("creative_versions").select("id").eq("creative_id", frank.creativeId)).data).toHaveLength(1);
});

test("a carousel with nothing uploaded still moves between its empty slides", async ({ page, frank }) => {
  await admin.from("creatives").update({ formats: ["ig_carousel"], slide_count: 2 }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const media = page.locator(".ig-media");
  await expect(media.locator(".car-count")).toHaveText("1 / 2");
  await expect(media).toContainText("Slide 1 has no artwork yet.");
  await media.getByRole("button", { name: "Next slide" }).click();
  await expect(media.locator(".car-count")).toHaveText("2 / 2");
  await expect(media).toContainText("Slide 2 has no artwork yet.");

  const token = await frank.createSharedLink();
  await page.setViewportSize(PHONE_VIEWPORT);
  await page.goto(`${APP_URL}/review/${token}`);
  const phone = page.locator(".phone .ig-media");
  await expect(phone.locator(".car-count")).toHaveText("1 / 2", { timeout: 15_000 });
  await phone.getByRole("button", { name: "Next slide" }).click();
  await expect(phone.locator(".car-count")).toHaveText("2 / 2");
  await expect(phone).toContainText("Slide 2 has no artwork yet.");
});
