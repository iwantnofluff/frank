import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, openFilters, pickOnly } from "./fixtures";

// A view keeps its filters (phase189, direct instruction): changing the
// statuses, languages, platform, media or format shown is a change to the view, to save
// (Save View on the Main Table) or Cancel; a saved view brings its
// filters back when it's opened.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

test.use({ viewport: { width: 1680, height: 900 } });

test("changing a filter asks to save the view or Cancel; a saved view keeps its filters", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 86_400_000).toISOString(), format: "ig_feed", formats: ["ig_feed", "ig_story_static"] }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap, .empty", { timeout: 20_000 });
  const save = page.locator(".split", { hasText: "Save View" });
  const cancel = page.locator(".calbar").getByRole("button", { name: "Cancel", exact: true });
  // Every filter is in the Filters menu (direct instruction, 3 Dec 2026).
  const platform = page.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: "Platform", exact: true });
  await expect(save).toHaveCount(0);

  // A platform picked: a change; Cancel puts it back.
  await openFilters(page);
  await pickOnly(page, "Platform", []);
  await expect(platform).toHaveText("No Platforms");
  await expect(save).toBeVisible();
  await cancel.click();
  await openFilters(page);
  await expect(platform).toHaveText("All Platforms");
  await expect(save).toHaveCount(0);

  // A status, a language and Video: saved as a new view.
  await page.getByRole("button", { name: "Status", exact: true }).click();
  await page.getByRole("dialog", { name: "Statuses" }).getByRole("checkbox", { name: "All Statuses" }).click();
  await page.getByRole("dialog", { name: "Statuses" }).getByRole("checkbox", { name: "4. Client Review" }).click();
  await page.getByRole("dialog", { name: "Statuses" }).getByRole("button", { name: "Done" }).click();
  await expect(save).toBeVisible();
  await page.getByRole("button", { name: "Language", exact: true }).click();
  const langs = page.getByRole("dialog", { name: "Languages" });
  await langs.getByRole("checkbox", { name: "All Languages" }).click();
  await langs.getByRole("checkbox", { name: "Hindi" }).click();
  await langs.getByRole("button", { name: "Done" }).click();
  await openFilters(page);
  await page.getByRole("dialog", { name: "Filters" }).getByLabel("Media").selectOption("video");
  await pickOnly(page, "Format", ["Post"]);
  await save.locator(".btn.primary").first().click();
  await page.fill("#viewName", "Hindi Review");
  await page.click('.scrim button:has-text("Save")');
  await expect(page.locator('.vtab[aria-selected="true"]', { hasText: "Hindi Review" })).toBeVisible();
  await expect(save).toHaveCount(0);
  const view = (await admin.from("calendar_views").select("filters").eq("project_id", frank.projectId).eq("name", "Hindi Review").single()).data!;
  expect(view.filters).toEqual({ statuses: ["4"], languages: ["Hindi"], type: "video", formats: ["post"] });

  // The Main Table shows everything; the view brings its filters back.
  await page.locator(".vtab", { hasText: "Main" }).click();
  await openFilters(page);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveText("All Statuses");
  await expect(page.getByLabel("Media")).toHaveValue("all");
  await expect(page.getByRole("button", { name: "Format", exact: true })).toHaveText("All Formats");
  await expect(page.getByRole("button", { name: "Language", exact: true })).toHaveText("All Languages");
  await expect(save).toHaveCount(0);
  await page.locator(".vtab", { hasText: "Hindi Review" }).click();
  await openFilters(page);
  await expect(page.getByRole("button", { name: "Status", exact: true })).toHaveText("4. Client Review");
  await expect(page.getByLabel("Media")).toHaveValue("video");
  await expect(page.getByRole("button", { name: "Format", exact: true })).toHaveText("Post");
  await expect(page.getByRole("button", { name: "Language", exact: true })).toHaveText("Hindi");
  await expect(page.locator(".split", { hasText: "Save" })).toHaveCount(0);
});

// Show (All, Active, Archived), Creatives and Copy (All, Yes, No), in the
// Filters menu (direct instruction, 3 Dec 2026). With All, an archived post
// shows faded among the active, and a selection of both can Archive the
// active and Restore the archived.
test("Show, Creatives and Copy filter the table; a mixed selection archives or restores its own", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const at = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
  await admin.from("creatives").update({ name: "Art And Copy", scheduled_at: at(1) }).eq("id", frank.creativeId);
  await frank.createArtworkVersion(frank.creativeId, 1, "a.png");
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Hello" });
  const art = await frank.createCreativeAtStage(2, "Art Only");
  await frank.createArtworkVersion(art, 1, "b.png");
  const bare = await frank.createCreativeAtStage(2, "Nothing Yet");
  const gone = await frank.createCreativeAtStage(2, "Archived Post");
  await admin.from("creatives").update({ scheduled_at: at(1) }).in("id", [art, bare, gone]);
  await admin.from("creatives").update({ archived_at: new Date().toISOString() }).eq("id", gone);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap", { timeout: 20_000 });
  const names = () => page.locator("tr[data-row] .pname").allTextContents().then((n) => n.sort());
  await expect.poll(names).toEqual(["Art And Copy", "Art Only", "Nothing Yet"]);
  const menu = await openFilters(page);
  await expect(menu.getByLabel("Show", { exact: true })).toHaveValue("active");
  await menu.getByLabel("Creatives").selectOption("yes");
  await expect.poll(names).toEqual(["Art And Copy", "Art Only"]);
  await menu.getByLabel("Copy").selectOption("no");
  await expect.poll(names).toEqual(["Art Only"]);
  await menu.getByLabel("Creatives").selectOption("no");
  await expect.poll(names).toEqual(["Nothing Yet"]);
  await menu.getByLabel("Creatives").selectOption("all");
  await menu.getByLabel("Copy").selectOption("all");

  await menu.getByLabel("Show", { exact: true }).selectOption("all");
  await expect.poll(names).toEqual(["Archived Post", "Art And Copy", "Art Only", "Nothing Yet"]);
  await expect(page.locator("tr.is-archived")).toHaveText(/Archived Post/);
  await page.keyboard.press("Escape");
  await page.getByLabel("Select Nothing Yet").check();
  await page.getByLabel("Select Archived Post").check();
  const bar = page.locator(".selectionbar");
  await expect(bar.getByRole("button", { name: "Archive", exact: true })).toBeVisible();
  await expect(bar.getByRole("button", { name: "Duplicate" })).toHaveCount(0);
  await bar.getByRole("button", { name: "Restore", exact: true }).click();
  const archivedAt = async (id: string) => (await admin.from("creatives").select("archived_at").eq("id", id).single()).data!.archived_at;
  await expect.poll(() => archivedAt(gone)).toBeNull();
  expect(await archivedAt(bare)).toBeNull();
});

// Direct instruction, 28 Dec 2026: what a post goes out as, every one
// listed, together with the platform and media on the same format.
test("Format filters by Post, Carousel, Reel or Story, with the other filters", async ({ page, browser, frank }) => {
  test.setTimeout(120_000);
  const at = new Date(Date.now() + 3_600_000).toISOString();
  const make = async (name: string, formats: string[]) => {
    const id = await frank.createCreativeAtStage(2, name);
    await admin.from("creatives").update({ scheduled_at: at, format: formats[0], formats }).eq("id", id);
  };
  await admin.from("creatives").update({ name: "Feed", scheduled_at: at, format: "ig_feed", formats: ["ig_feed"] }).eq("id", frank.creativeId);
  await make("Story Still", ["ig_story_static"]);
  await make("Story Film", ["fb_story_video"]);
  await make("Feed And Story", ["li_image", "ig_story_static"]);
  await make("Email", ["em_full"]);
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.waitForSelector(".tblwrap", { timeout: 20_000 });
  const names = () => page.locator("tr[data-row] .pname").allTextContents().then((n) => n.sort());
  const menu = await openFilters(page);
  const button = (name: string) => menu.getByRole("button", { name, exact: true });
  await expect(menu.locator(".filters-k")).toHaveText(["Status", "Language", "Platform", "Format", "Media", "Show", "Creatives", "Copy"]);
  // All of them, though nothing here is a Carousel or Reel.
  await button("Format").click();
  const formats = page.getByRole("dialog", { name: "Formats", exact: true });
  await expect(formats.getByRole("checkbox")).toHaveText(["All Formats", "Post", "Carousel", "Reel", "Story", "YouTube Video", "YouTube Thumbnail", "Ad", "Other"]);
  // None out of sight: the list isn't scrolling.
  const cut = (pop: typeof formats) => pop.locator(".cp-b").evaluate((el) => el.scrollHeight - el.clientHeight);
  expect(await cut(formats)).toBeLessThanOrEqual(1);
  if (process.env.SHOT_DIR) {
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${process.env.SHOT_DIR}/format-filter.png` });
  }
  // One unticked, then ticked again: All, the email back too.
  await formats.getByRole("checkbox", { name: "Post" }).click();
  await expect(button("Format")).toHaveText("7 Formats");
  await expect.poll(names).toEqual(["Email", "Feed And Story", "Story Film", "Story Still"]);
  await formats.getByRole("checkbox", { name: "Post" }).click();
  await expect(button("Format")).toHaveText("All Formats");
  await expect.poll(names).toEqual(["Email", "Feed", "Feed And Story", "Story Film", "Story Still"]);
  await formats.getByRole("button", { name: "Done" }).click();

  await pickOnly(page, "Format", ["Other"]);
  await expect.poll(names).toEqual(["Email"]);
  await pickOnly(page, "Format", "all");

  // Two platforms.
  await pickOnly(page, "Platform", ["Facebook", "LinkedIn"]);
  await expect(button("Platform")).toHaveText("2 Platforms");
  await expect.poll(names).toEqual(["Feed And Story", "Story Film"]);
  // A LinkedIn image that's also an Instagram Story isn't a LinkedIn Story.
  await pickOnly(page, "Format", ["Story"]);
  await expect.poll(names).toEqual(["Story Film"]);
  await pickOnly(page, "Platform", ["Instagram"]);
  await expect.poll(names).toEqual(["Feed And Story", "Story Still"]);
  await menu.getByLabel("Media").selectOption("video");
  await expect.poll(names).toEqual([]);

  // On a phone too.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await frank.loginAsStaff(phone);
  await phone.goto(`${APP_URL}/projects/${frank.projectId}`);
  await phone.getByRole("button", { name: /Filters/ }).click();
  await pickOnly(phone, "Format", ["Story"]);
  await expect(phone.locator("[data-post]")).toHaveCount(3);
  await phone.getByRole("dialog", { name: "Filters" }).getByRole("button", { name: "Platform", exact: true }).click();
  expect(await cut(phone.getByRole("dialog", { name: "Platforms", exact: true }))).toBeLessThanOrEqual(1);
  if (process.env.SHOT_DIR) {
    await phone.waitForTimeout(600);
    await phone.screenshot({ path: `${process.env.SHOT_DIR}/format-phone.png` });
  }
  await phone.close();
});

// Direct instruction, 28 Dec 2026.
for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  test(`Platform and Format grey each other out, ${size.width}px wide`, async ({ page, frank }) => {
    await page.setViewportSize(size);
    await frank.loginAsStaff(page);
    await page.goto(`${APP_URL}/projects/${frank.projectId}`);
    await page.getByRole("button", { name: /^Filters/ }).click();
    const menu = page.getByRole("dialog", { name: "Filters" });
    const open = async (name: "Platform" | "Format") => {
      await menu.getByRole("button", { name, exact: true }).click();
      return page.getByRole("dialog", { name: `${name}s`, exact: true });
    };
    const done = async () => {
      await page.getByRole("button", { name: "Done", exact: true }).click();
      await expect(page.getByRole("button", { name: "Done", exact: true })).toHaveCount(0);
    };
    const tick = async (name: "Platform" | "Format", label: string) => {
      await (await open(name)).getByRole("checkbox", { name: label, exact: true }).click();
      await done();
    };
    const greyed = async (name: "Platform" | "Format", labels: string[]) => {
      const pop = await open(name);
      await expect(pop.locator(".cpr:disabled")).toHaveText(labels);
      for (const l of labels) await expect(pop.getByRole("checkbox", { name: l, exact: true })).toHaveAttribute("aria-checked", "false");
      if (process.env.SHOT_DIR && labels.length) {
        await page.waitForTimeout(600);
        await page.screenshot({ path: `${process.env.SHOT_DIR}/grey-${name}-${size.width}.png` });
      }
      await done();
    };
    await tick("Platform", "YouTube");
    await greyed("Format", ["YouTube Video", "YouTube Thumbnail"]);
    await tick("Format", "Story");
    await expect(menu.getByRole("button", { name: "Format", exact: true })).toHaveText("5 Formats");
    await greyed("Platform", ["WhatsApp"]);
    // Back as they were.
    await tick("Format", "Story");
    await greyed("Platform", []);
    await tick("Platform", "YouTube");
    await greyed("Format", []);
    await expect(menu.getByRole("button", { name: "Format", exact: true })).toHaveText("All Formats");
    await expect(menu.getByRole("button", { name: "Platform", exact: true })).toHaveText("All Platforms");
  });
}

// Saved before Platform took ticks: one, Meta standing for three.
test("a view saved with Meta opens with Instagram, Facebook and WhatsApp ticked, and nothing to save", async ({ page, frank }) => {
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { error } = await admin.from("calendar_views").insert({
    agency_id: frank.agencyId, project_id: frank.projectId, name: "Old Meta", created_by: staffId, column_order: [], hidden_columns: [], column_widths: {}, filters: { platform: "meta" },
  });
  expect(error).toBeNull();
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.locator(".vtab", { hasText: "Old Meta" }).click({ timeout: 20_000 });
  const menu = await openFilters(page);
  await expect(menu.getByRole("button", { name: "Platform", exact: true })).toHaveText("3 Platforms");
  await menu.getByRole("button", { name: "Platform", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Platforms" }).getByRole("checkbox", { checked: true })).toHaveText(["Instagram", "Facebook", "WhatsApp"]);
  await expect(page.locator(".split", { hasText: "Save" })).toHaveCount(0);
});
