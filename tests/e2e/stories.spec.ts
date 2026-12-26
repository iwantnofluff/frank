import { createClient } from "@supabase/supabase-js";
import type { Page } from "@playwright/test";
import { test, expect, APP_URL } from "./fixtures";

// Stories (direct instruction): an Instagram Story, Facebook Story or
// WhatsApp Status post has a number of stories, 1 to 20, like a
// carousel's slides; an upload and a Text on Image box for each; and no
// Copy. On the phone, several show Instagram's bars along the top.

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function picture(page: Page, colour: string, name: string) {
  const b64 = await page.evaluate((c) => {
    const cv = document.createElement("canvas");
    cv.width = 360;
    cv.height = 640;
    const g = cv.getContext("2d")!;
    g.fillStyle = c;
    g.fillRect(0, 0, 360, 640);
    return cv.toDataURL("image/png").split(",")[1];
  }, colour);
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
}

test("a story post takes a number of stories, an upload and Text on Image for each, and no Copy", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ format: "ig_story", formats: ["ig_story"], slide_count: null }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);

  // Brief: Stories, 1 to 20, starting at 1; three chosen and saved.
  await page.locator(".btn.primary", { hasText: /^Edit$/ }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  const count = page.getByLabel(/^Stories/);
  await expect(count).toHaveValue("1");
  await expect(count.locator("option")).toHaveText(Array.from({ length: 20 }, (_, i) => String(i + 1)));
  await count.selectOption("3");
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(async () => (await admin.from("creatives").select("slide_count").eq("id", frank.creativeId).single()).data?.slide_count).toBe(3);

  // Content: three upload slots, a Text on Image box per story, no Copy.
  await page.getByRole("tab", { name: "Content" }).click();
  // The artwork's slots (a Story is a video post, so a Thumbnail's slot is
  // there too, phase118).
  await expect(page.locator('.cslots[aria-label="Slides"] .cslot')).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Add story 2" })).toBeVisible();
  // No copy to write: its place, greyed, saying why (direct instruction,
  // 9 Dec 2026: the window has every column the table has).
  await expect(page.locator(".msection-h.unused", { hasText: /^Copy$/ })).toBeVisible();
  await expect(page.locator('[data-focus="copy"]')).toHaveCount(0);
  // Text on Image, a box per story, on Production (direct instruction).
  await page.getByRole("tab", { name: "Production" }).click();
  await expect(page.locator(".msection-h", { hasText: /^Text on Image$/ })).toBeVisible();
  for (const n of [1, 2, 3]) await expect(page.getByText(`Story ${n}`, { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Content" }).click();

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
  await page.keyboard.press("Escape");
  await expect(page.locator(".modal")).toHaveCount(0);

  // On the phone: three bars, the first lit; the next story lights two.
  const bars = page.locator(".ig.story .story-bars i");
  await expect(bars).toHaveCount(3, { timeout: 15_000 });
  await expect(page.locator(".ig.story .story-bars i.on")).toHaveCount(1);
  await expect(page.locator(".ig.story .car-dots, .ig.story .car-count")).toHaveCount(0);
  await page.getByRole("button", { name: "Next story" }).click();
  await expect(page.locator(".ig.story .story-bars i.on")).toHaveCount(2);
});

// Reported directly: a new post of a single story was refused ("violates
// check constraint creatives_slide_count_check"), the count's 2–20 being a
// carousel's. One story is saved with no count, as a single piece, and a
// set going back down to one does the same.
test("a post of one story is created, and a set brought down to one is saved", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await page.getByRole("button", { name: "New Post", exact: true }).click();
  await page.fill("#nbName", "One Story E2E");
  await page.fill("#nbDate", "2027-03-12");
  await page.click("#nbFmt");
  await page.getByRole("dialog", { name: "Formats" }).getByRole("checkbox", { name: "Instagram Static Story" }).click();
  await page.keyboard.press("Escape");
  // A single piece: no count to choose.
  await expect(page.getByLabel(/^Stories/)).toHaveCount(0);
  await page.click('button:has-text("Create Post")');
  await expect(page.getByRole("tab", { name: "Content" })).toBeEnabled();
  await expect(page.getByText(/violates check constraint/)).toHaveCount(0);
  const made = (await admin.from("creatives").select("id, slide_count, formats").eq("project_id", frank.projectId).eq("name", "One Story E2E").single()).data!;
  expect(made.slide_count).toBeNull();
  expect(made.formats).toEqual(["ig_story_static"]);
  await page.keyboard.press("Escape");

  // Three, then back to one.
  await admin.from("creatives").update({ format: "ig_story", formats: ["ig_story"], slide_count: 3 }).eq("id", frank.creativeId);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.locator(".btn.primary", { hasText: /^Edit$/ }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.getByLabel(/^Stories/)).toHaveValue("3");
  await page.getByLabel(/^Stories/).selectOption("1");
  await page.locator(".modal-f").getByRole("button", { name: "Save", exact: true }).click();
  await expect.poll(async () => (await admin.from("creatives").select("slide_count").eq("id", frank.creativeId).single()).data?.slide_count).toBeNull();
  await expect(page.getByText(/violates check constraint/)).toHaveCount(0);
});

// Decided directly, 23 Dec 2026: Stories by what they're made of, and Pins
// by what they show, in place of the plain Story and Pin, which stay on the
// posts already in them until someone picks another.
test("a series is 2 to 20 on both platforms; the old Story and Pin can't be picked again", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty");
  await page.getByRole("button", { name: "New Post", exact: true }).click();
  await page.fill("#nbName", "Series E2E");
  await page.fill("#nbDate", "2027-03-12");
  await page.click("#nbFmt");
  const formats = page.getByRole("dialog", { name: "Formats" });
  for (const name of ["Instagram Story", "Facebook Story", "Pinterest Pin"]) await expect(formats.getByRole("checkbox", { name, exact: true })).toHaveCount(0);
  await expect(formats.getByRole("checkbox", { name: /^Pinterest / })).toHaveCount(7);
  await formats.getByRole("checkbox", { name: "Instagram Series - Static" }).click();
  await formats.getByRole("checkbox", { name: "Facebook Series - Static" }).click();
  await page.keyboard.press("Escape");
  const count = page.getByLabel(/^Stories/);
  await expect(count).toHaveValue("2");
  await expect(count.locator("option")).toHaveText(Array.from({ length: 19 }, (_, i) => String(i + 2)));
  await count.selectOption("4");
  await page.click('button:has-text("Create Post")');
  await expect(page.getByRole("tab", { name: "Content" })).toBeEnabled();
  const made = (await admin.from("creatives").select("slide_count, formats").eq("project_id", frank.projectId).eq("name", "Series E2E").single()).data!;
  expect(made).toEqual({ slide_count: 4, formats: ["ig_series_static", "fb_series_static"] });

  // A post still on the old Story: ticked, under No longer offered here.
  await admin.from("creatives").update({ format: "ig_story", formats: ["ig_story"], slide_count: null }).eq("id", frank.creativeId);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.locator(".btn.primary", { hasText: /^Edit$/ }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  await page.click("#nbFmt");
  const old = page.getByRole("dialog", { name: "Formats" }).getByRole("group", { name: "No longer offered here" });
  await expect(old.getByRole("checkbox", { name: "Instagram Story", exact: true })).toHaveAttribute("aria-checked", "true");
});

// In the table's hover, a Story's phone is the same as every other post's
// (reported directly, 25 Dec 2026: it stopped at the artwork, so was
// shorter), laid out as on the post's page: the artwork whole, the reply
// bar under it.
test("a story's preview on hover is a full phone, as a feed post's is", async ({ page, frank }) => {
  test.setTimeout(90_000);
  const now = new Date();
  const scheduled_at = new Date(now.getFullYear(), now.getMonth(), 15, 12).toISOString();
  for (const [name, format] of [["Hover story", "ig_story_static"], ["Hover feed", "ig_feed"]]) {
    const id = await frank.createCreativeAtStage(4, name);
    const { error } = await admin.from("creatives").update({ format, formats: [format], scheduled_at }).eq("id", id);
    expect(error).toBeNull();
  }
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  const pop = page.locator(".evpop.on");
  const hover = async (name: string) => {
    await page.mouse.move(5, 5);
    await expect(pop).toHaveCount(0);
    await page.locator("tr[data-row]", { hasText: name }).locator(".artcell").first().hover({ timeout: 20_000 });
    await expect(pop).toContainText("No artwork yet", { timeout: 10_000 });
    return (await pop.boundingBox())!;
  };
  const feed = await hover("Hover feed");
  const story = await hover("Hover story");
  expect([story.width, story.height]).toEqual([feed.width, feed.height]);
  await expect(pop).toHaveClass(/story/);
  const art = (await pop.locator(".ig-media > *").first().boundingBox())!;
  expect(art.height / art.width).toBeCloseTo(16 / 9, 1);
  const reply = (await pop.locator(".ig-reply").boundingBox())!;
  expect(reply.y).toBeGreaterThanOrEqual(art.y + art.height - 1);
  expect(reply.y + reply.height).toBeLessThanOrEqual(story.y + story.height);
});
