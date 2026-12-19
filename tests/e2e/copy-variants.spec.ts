import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL } from "./fixtures";

// A Meta ad's caption and headline variants (decided directly, 11 Dec
// 2026): Caption A–C and Headline A–E, A being its Primary Text and
// Headline. In the post's window, the table (Paid Campaign's columns) and
// the phone: picked in Versions on the post's page, under the phone on a
// review link. The
// copy is seeded (saving it in the window proofreads it with Frank).
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Every field, as the fixture's own keeps the caption alone.
// Its copy, on an ad with Caption A–C and Headline A–E (phase224's 3 and
// 5; a new ad has 1 and 1 since phase226), unless the test sets its own.
async function seedCopy(creativeId: string, staffEmail: string, fields: Record<string, string>, counts = { caption_count: 3, headline_count: 5 }) {
  await admin.from("creatives").update(counts).eq("id", creativeId);
  const staffId = (await admin.from("users").select("id").eq("email", staffEmail).single()).data!.id;
  const { error } = await admin.from("copy_versions").insert({ creative_id: creativeId, version_no: 1, source: "in_app_edit", created_by: staffId, fields });
  if (error) throw error;
}

const FIELDS = {
  primary: "Caption A, the first ask.",
  primary_b: "Caption B, a softer ask.",
  headline: "Headline A",
  headline_c: "Headline C here",
  cta: "Shop now",
};

test("a Meta ad's variants: in its window, in the phone with pickers, and on a review link", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ format: "meta_feed", formats: ["meta_feed"] }).eq("id", frank.creativeId);
  await seedCopy(frank.creativeId, frank.staffEmail, FIELDS);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);

  // The phone shows A; Versions offers only the variants written, as
  // Caption and Headline after Copy (direct instruction, 11 Dec 2026), and
  // nothing's left under the phone.
  const phone = page.locator(".phoneframe");
  await expect(phone).toContainText("Caption A, the first ask.", { timeout: 20_000 });
  await expect(phone).toContainText("Headline A");
  await expect(page.getByRole("group", { name: "Caption shown" })).toHaveCount(0);
  await page.getByRole("button", { name: "Versions" }).click();
  const menu = page.getByRole("dialog", { name: "Versions" });
  await expect(menu.locator(".vsel label")).toHaveText(["Creative", "Copy", "Caption", "Headline"]);
  await expect(menu.locator("#vCaption option")).toHaveText(["A", "B"]);
  await expect(menu.locator("#vHeadline option")).toHaveText(["A", "C"]);
  await menu.locator("#vCaption").selectOption({ label: "B" });
  await menu.locator("#vHeadline").selectOption({ label: "C" });
  await expect(phone).toContainText("Caption B, a softer ask.");
  await expect(phone).toContainText("Headline C here");
  await expect(phone).not.toContainText("Caption A, the first ask.");
  await page.keyboard.press("Escape");

  // Its window: Caption A–C and Headline A–E, as written.
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.locator(".modal [data-copy-field] > label")).toHaveText([
    "Caption A", "Caption B", "Caption C", "Headline A", "Headline B", "Headline C", "Headline D", "Headline E", "Description", "Call to Action",
  ]);
  await expect(page.locator('.modal [data-copy-field="primary_b"] textarea')).toHaveValue("Caption B, a softer ask.");
  await expect(page.locator('.modal [data-copy-field="headline_c"] input')).toHaveValue("Headline C here");

  // A review link: Versions too (direct instruction, 17 Dec 2026), just
  // Caption and Headline; nothing under the phone.
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  await page.getByRole("button", { name: "Versions" }).click({ timeout: 20_000 });
  const linkMenu = page.getByRole("dialog", { name: "Versions" });
  await expect(linkMenu.locator(".vsel label")).toHaveText(["Caption", "Headline"]);
  await expect(linkMenu.locator(".vmenu-sep")).toHaveCount(0);
  await linkMenu.locator("#vCaption").selectOption({ label: "B" });
  await expect(page.locator(".phoneframe")).toContainText("Caption B, a softer ask.");
  await expect(page.getByRole("group", { name: "Caption shown" })).toHaveCount(0);
});

test("any other post: no pickers, and the variants' place in its window greyed", async ({ page, frank }) => {
  await admin.from("creatives").update({ format: "ig_feed", formats: ["ig_feed"] }).eq("id", frank.creativeId);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "Just a caption." });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(page.locator(".phoneframe")).toContainText("Just a caption.", { timeout: 20_000 });
  await expect(page.getByRole("group", { name: "Caption shown" })).toHaveCount(0);
  // Its table has no caption and headline columns: no greyed place for
  // them (19 Dec 2026), only where the table shows them (9 Dec).
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.locator(".modal .field.unused", { hasText: "Captions and Headlines" })).toHaveCount(0);
  const { data: proj } = await admin.from("projects").select("default_column_order").eq("id", frank.projectId).single();
  await admin
    .from("projects")
    .update({ default_column_order: [...(proj?.default_column_order ?? []), "captionA", "headlineA"] })
    .eq("id", frank.projectId);
  await page.reload();
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Content" }).click();
  const greyed = page.locator(".modal .field.unused", { hasText: "Captions and Headlines" });
  await expect(greyed).toContainText("For Meta ads, 1 to 10 of each.");
});

test("a Paid Campaign's table has a column per variant, an empty one opening the window at its field", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "Variant Columns");
  await page.locator("#newType").selectOption({ label: "Paid Campaign" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);
  const projectId = page.url().match(/projects\/([^/?]+)/)![1];
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: post } = await admin
    .from("creatives")
    .insert({ project_id: projectId, name: "Ad one", format: "meta_feed", formats: ["meta_feed"], stage: 2, scheduled_at: new Date().toISOString(), created_by: staffId, caption_count: 3, headline_count: 5 })
    .select("id")
    .single();
  await seedCopy(post!.id, frank.staffEmail, FIELDS);
  await page.reload();
  const col = async (key: string) => {
    const i = await page.locator(".tbl thead th[data-col-key]").evaluateAll((ths, k) => ths.findIndex((t) => t.getAttribute("data-col-key") === k), key);
    return page.locator(".tbl tbody tr").filter({ hasText: "Ad one" }).locator("td").nth(i + 1);
  };
  await expect(page.locator(".tbl thead")).toBeVisible({ timeout: 20_000 });
  await expect(await col("captionB")).toContainText("Caption B, a softer ask.");
  await expect(await col("headlineC")).toContainText("Headline C here");
  await (await col("captionC")).getByRole("button", { name: "Add Caption C" }).click();
  await expect(page.locator('.modal [data-copy-field="primary_c"] textarea')).toBeFocused({ timeout: 10_000 });
});

// On a review link, a client can see each caption and headline too, on a
// phone as on a computer (reported directly, 17 Dec 2026: a phone only
// ever showed A).
test("a review link offers an ad's captions and headlines, on a computer and a phone", async ({ page, frank }) => {
  test.setTimeout(90_000);
  await admin.from("creatives").update({ format: "meta_feed", formats: ["meta_feed"], stage: 4 }).eq("id", frank.creativeId);
  await seedCopy(frank.creativeId, frank.staffEmail, FIELDS);
  const token = await frank.createSharedLink();
  for (const size of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(size);
    await page.goto(`${APP_URL}/review/${token}`);
    await page.getByRole("button", { name: "Versions" }).click({ timeout: 20_000 });
    const menu = page.getByRole("dialog", { name: "Versions" });
    await menu.locator("#vCaption").selectOption({ label: "B" });
    await expect(page.getByText(FIELDS.primary_b).first()).toBeVisible();
    await menu.locator("#vHeadline").selectOption({ label: "C" });
    await expect(page.getByText(FIELDS.headline_c).first()).toBeVisible();
    // Reset puts A back.
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(page.getByText(FIELDS.primary).first()).toBeVisible();
    await page.keyboard.press("Escape");
  }
});

// How many captions and headlines, chosen per ad in its Brief (phase224,
// decided directly, 17 Dec 2026): 3 and 5 to start, each 1 to 10. Its
// Content tab asks for that many, the table adds columns past Caption C
// and Headline E while an ad has more (a dash where one has fewer), and a
// review link offers them.
test("an ad's Brief sets how many captions and headlines; the Content tab, table and review link follow", async ({ page, frank }) => {
  test.setTimeout(150_000);
  await admin.from("creatives").update({ format: "meta_feed", formats: ["meta_feed"], stage: 4 }).eq("id", frank.creativeId);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await expect(async () => {
    await page.getByRole("button", { name: "Edit", exact: true }).click();
    await page.getByRole("tab", { name: "Brief" }).click({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });

  // 1 and 1 to start (phase226); 5 and 2 chosen, saved at once.
  await expect(page.locator("#nbCaptions")).toHaveValue("1");
  await expect(page.locator("#nbHeadlines")).toHaveValue("1");
  await expect(page.locator("#nbCaptions option")).toHaveCount(10);
  await page.locator("#nbCaptions").selectOption("5");
  await page.locator("#nbHeadlines").selectOption("2");
  await expect
    .poll(async () => (await admin.from("creatives").select("caption_count, headline_count").eq("id", frank.creativeId).single()).data)
    .toEqual({ caption_count: 5, headline_count: 2 });

  // Content: Caption A–E (each a box for paragraphs) and Headline A–B.
  await page.getByRole("tab", { name: "Content" }).click();
  await expect(page.locator(".modal [data-copy-field] > label")).toHaveText([
    "Caption A", "Caption B", "Caption C", "Caption D", "Caption E", "Headline A", "Headline B", "Description", "Call to Action",
  ]);
  await expect(page.locator('.modal [data-copy-field="primary_e"] textarea')).toBeVisible();
  await page.keyboard.press("Escape");

  // Written: a Paid Campaign's table adds Caption D and E after Caption C;
  // Headline C–E read as a dash on this ad.
  await seedCopy(frank.creativeId, frank.staffEmail, { primary: "Cap A", primary_d: "Cap D words", primary_e: "Cap E words", headline: "Head A", headline_b: "Head B", headline_c: "Old C" }, { caption_count: 5, headline_count: 2 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "Counted Variants");
  await page.locator("#newType").selectOption({ label: "Paid Campaign" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);
  const projectId = page.url().match(/projects\/([^/?]+)/)![1];
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  const { data: ad } = await admin
    .from("creatives")
    .insert({ project_id: projectId, name: "Counted ad", format: "meta_feed", formats: ["meta_feed"], stage: 2, scheduled_at: new Date().toISOString(), created_by: staffId, caption_count: 5, headline_count: 2 })
    .select("id")
    .single();
  await seedCopy(ad!.id, frank.staffEmail, { primary: "Cap A", primary_d: "Cap D words", primary_e: "Cap E words", headline: "Head A", headline_b: "Head B", headline_c: "Old C" }, { caption_count: 5, headline_count: 2 });
  await page.reload();
  const heads = page.locator(".tbl thead th[data-col-key]");
  await expect(heads.first()).toBeVisible({ timeout: 20_000 });
  const keys = await heads.evaluateAll((ths) => ths.map((t) => t.getAttribute("data-col-key")));
  const at = (k: string) => keys.indexOf(k);
  expect(at("captionD")).toBe(at("captionC") + 1);
  expect(at("captionE")).toBe(at("captionD") + 1);
  expect(at("captionF")).toBe(-1);
  expect(at("headlineF")).toBe(-1);
  const cell = (k: string) => page.locator("tr[data-row]", { hasText: "Counted ad" }).locator("td").nth(at(k) + 1);
  await expect(cell("captionE")).toContainText("Cap E words");
  await expect(cell("headlineC")).not.toContainText("Old C");

  // A review link: Caption A, D and E (the written ones), Headline A and B.
  const token = await frank.createSharedLink();
  await page.goto(`${APP_URL}/review/${token}`);
  await page.getByRole("button", { name: "Versions" }).click({ timeout: 20_000 });
  const menu = page.getByRole("dialog", { name: "Versions" });
  await expect(menu.locator("#vCaption option")).toHaveText(["A", "D", "E"]);
  await expect(menu.locator("#vHeadline option")).toHaveText(["A", "B"]);
  await menu.locator("#vCaption").selectOption({ label: "E" });
  await expect(page.locator(".phoneframe")).toContainText("Cap E words");
});

// A Meta ad's caption and headline take comments on their words, as a
// post's caption does (reported directly, 17 Dec 2026), on the one
// showing: a comment on Caption B's words is Caption B's.
test("an ad's caption and headline words can be commented on, as the variant showing", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ format: "meta_feed", formats: ["meta_feed"] }).eq("id", frank.creativeId);
  await seedCopy(frank.creativeId, frank.staffEmail, FIELDS);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  const select = (where: string, words: string) =>
    page.locator(where).first().evaluate((el, w) => {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        const at = (node.textContent ?? "").indexOf(w);
        if (at < 0) continue;
        const range = document.createRange();
        range.setStart(node, at);
        range.setEnd(node, at + w.length);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
        el.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        return;
      }
      throw new Error(`"${w}" not found`);
    }, words);
  const composer = page.locator("aside.cmts > .composer");
  const anchorOf = async (body: string) =>
    (await admin.from("comments").select("anchor").eq("creative_id", frank.creativeId).eq("body", body).maybeSingle()).data?.anchor;

  // Caption B shown, its words picked.
  await expect(page.locator(".phoneframe")).toContainText("Caption A, the first ask.", { timeout: 20_000 });
  await page.getByRole("button", { name: "Versions" }).click();
  await page.getByRole("dialog", { name: "Versions" }).locator("#vCaption").selectOption({ label: "B" });
  await page.keyboard.press("Escape");
  await expect(async () => {
    await select(".phoneframe .ig-cap .hl-target", "softer ask");
    await expect(composer.locator(".cdraft")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(composer.locator(".cdraft .hl-a")).toHaveText("Caption B: “softer ask”");
  await page.keyboard.type("Softer still");
  await composer.getByRole("button", { name: "Post" }).click();
  await expect.poll(() => anchorOf("Softer still"), { timeout: 10_000 }).toMatchObject({ type: "highlight", field: "primary_b", quote: "softer ask" });
  await expect(page.locator(".cmt", { hasText: "Softer still" }).locator(".hl-a")).toHaveText("Caption B: “softer ask”");
  await expect(page.locator(".phoneframe .ig-cap .hl-mark")).toHaveText("softer ask");

  // The headline in the ad's bar: Headline A's words.
  await expect(async () => {
    await select(".phoneframe .pp-ctabar .hl-target", "Headline A");
    await expect(composer.locator(".cdraft")).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 30_000 });
  await expect(composer.locator(".cdraft .hl-a")).toHaveText("Headline A: “Headline A”");
  await page.keyboard.type("Shorter headline");
  await composer.getByRole("button", { name: "Post" }).click();
  await expect.poll(() => anchorOf("Shorter headline"), { timeout: 10_000 }).toMatchObject({ type: "highlight", field: "headline", quote: "Headline A" });
});

// A new ad in a Paid Campaign planner has its numbers from the start, one
// of each (reported directly, 17 Dec 2026: they weren't there before a
// format was picked; phase226), saved with it; a duplicate keeps them.
test("a new ad starts with one caption and one headline, chosen before its format", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await frank.loginAsStaff(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${APP_URL}/clients/${frank.clientId}`);
  await page.waitForSelector(".clients, .empty");
  await page.click('button:has-text("New Project")');
  await page.click('.kopt:has-text("Content Planner")');
  await page.fill("#newName", "New Ads");
  await page.locator("#newType").selectOption({ label: "Paid Campaign" });
  await page.getByRole("button", { name: "Next" }).click();
  await page.getByRole("button", { name: "Create" }).click();
  await page.waitForURL(/\/projects\/.+/);
  const projectId = page.url().match(/projects\/([^/?]+)/)![1];
  await page.getByRole("button", { name: "New Post", exact: true }).first().click();
  await expect(page.locator("#nbCaptions")).toHaveValue("1", { timeout: 15_000 });
  await expect(page.locator("#nbHeadlines")).toHaveValue("1");
  await page.locator("#nbCaptions").selectOption("2");
  await page.fill("#nbName", "Counted from the start");
  await page.getByRole("button", { name: "Create Post" }).click();
  await expect
    .poll(async () => (await admin.from("creatives").select("caption_count, headline_count").eq("project_id", projectId).eq("name", "Counted from the start").maybeSingle()).data)
    .toEqual({ caption_count: 2, headline_count: 1 });

  const { data: made } = await admin.from("creatives").select("id").eq("project_id", projectId).eq("name", "Counted from the start").single();
  const staff = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await staff.auth.signInWithPassword({ email: frank.staffEmail, password: frank.staffPassword });
  const { data: copies, error } = await staff.rpc("duplicate_creatives", { p_creative_ids: [made!.id] });
  expect(error).toBeNull();
  expect((await admin.from("creatives").select("caption_count, headline_count").eq("id", (copies as string[])[0]).single()).data).toEqual({
    caption_count: 2,
    headline_count: 1,
  });
});
