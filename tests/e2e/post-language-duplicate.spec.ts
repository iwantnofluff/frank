import { createClient } from "@supabase/supabase-js";
import { test, expect, APP_URL, openFilters } from "./fixtures";

// A post's language and duplicating posts (phase187, decided directly,
// 2 Dec 2026): one language per post, picked in the table's Language column
// (after Time) or under Team on its Brief; a Languages filter beside
// Statuses; and Duplicate on ticked rows, "(Copy)" on the name, the status
// kept, nothing made for the post carried over.
const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Wide enough for the filters themselves (below 1,600px they're in the
// Filters button).
test.use({ viewport: { width: 1680, height: 900 } });

test("a post's language is picked in the table and its Brief, and filtered like Statuses", async ({ page, frank }) => {
  test.setTimeout(120_000);
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 86_400_000).toISOString() }).eq("id", frank.creativeId);
  const other = await frank.createCreativeAtStage(3, "Second Post");
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 2 * 86_400_000).toISOString() }).eq("id", other);
  const languageOf = async (id: string) => (await admin.from("creatives").select("language").eq("id", id).single()).data!.language;

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  // After Time.
  await expect(page.locator(".tbl thead th", { hasText: "Language" })).toBeVisible({ timeout: 20_000 });
  const heads = await page.locator(".tbl thead th").allTextContents();
  const at = heads.findIndex((h) => h.startsWith("Time"));
  expect(heads[at + 1]).toContain("Language");
  // Picked in the table.
  await page.getByLabel("Language of E2E Test Creative").selectOption("Hindi", { timeout: 20_000 });
  await expect.poll(() => languageOf(frank.creativeId)).toBe("Hindi");
  // Level with the rest of its row: its box is its words, its edge and
  // padding hung outside the cell's (reported, 2 Jan 2027: 2px low).
  const low = await page.getByLabel("Language of E2E Test Creative").evaluate((el) => {
    const [s, td] = [getComputedStyle(el), el.closest("td")!];
    const words = el.getBoundingClientRect().top + parseFloat(s.borderTopWidth) + parseFloat(s.paddingTop);
    return { off: words - td.getBoundingClientRect().top - parseFloat(getComputedStyle(td).paddingTop), spare: el.clientHeight - parseFloat(s.paddingTop) * 2 - parseFloat(s.lineHeight) };
  });
  expect(Math.abs(low.off)).toBeLessThan(0.6);
  expect(Math.abs(low.spare)).toBeLessThan(1);

  // The filter: Hindi alone shows only it; No Language only the other.
  await openFilters(page);
  await page.getByRole("button", { name: "Language", exact: true }).click();
  const pop = page.getByRole("dialog", { name: "Languages" });
  await pop.getByRole("checkbox", { name: "All Languages" }).click();
  await pop.getByRole("checkbox", { name: "Hindi" }).click();
  await pop.getByRole("button", { name: "Done" }).click();
  await openFilters(page);
  await expect(page.getByRole("button", { name: "Language", exact: true })).toHaveText("Hindi");
  await expect(page.locator("tr[data-row]", { hasText: "E2E Test Creative" })).toHaveCount(1);
  await expect(page.locator("tr[data-row]", { hasText: "Second Post" })).toHaveCount(0);
  await openFilters(page);
  await page.getByRole("button", { name: "Language", exact: true }).click();
  await pop.getByRole("checkbox", { name: "Hindi" }).click();
  await pop.getByRole("checkbox", { name: "No Language" }).click();
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(page.locator("tr[data-row]", { hasText: "Second Post" })).toHaveCount(1);
  await expect(page.locator("tr[data-row]", { hasText: "E2E Test Creative" })).toHaveCount(0);

  // On its Brief, under Team: saved as it's picked.
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByRole("tab", { name: "Brief" }).click();
  await expect(page.locator("#nbLanguage")).toHaveValue("Hindi");
  await page.locator("#nbLanguage").selectOption("French");
  await expect.poll(() => languageOf(frank.creativeId)).toBe("French");
  // The database keeps to the list.
  const { error } = await admin.from("creatives").update({ language: "Klingon" }).eq("id", frank.creativeId);
  expect(error?.message).toContain("creatives_language_check");
});

// Starred languages (phase191, direct instruction, 3 Dec 2026): per client,
// English to begin with; first in the Languages filter and in each language
// picker, the rest A to Z; starred and unstarred by the team in the filter.
test("a client's starred languages lead the lists, and the team stars them in the filter", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const starredOf = async () => (await admin.from("clients").select("starred_languages").eq("id", frank.clientId).single()).data!.starred_languages;
  expect(await starredOf()).toEqual(["English"]);
  await admin.from("creatives").update({ scheduled_at: new Date(Date.now() + 86_400_000).toISOString() }).eq("id", frank.creativeId);

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  // The picker: Starred, then the rest A to Z without them.
  const picker = page.getByLabel("Language of E2E Test Creative");
  await expect(picker.locator('optgroup[label="Starred"] option')).toHaveText(["English"], { timeout: 20_000 });
  const rest = await picker.locator('optgroup[label="All Languages"] option').allTextContents();
  expect(rest).not.toContain("English");
  expect(rest).toEqual([...rest].sort());

  // Star Hindi, unstar English, in the filter.
  await openFilters(page);
  await page.getByRole("button", { name: "Language", exact: true }).click();
  const pop = page.getByRole("dialog", { name: "Languages" });
  await pop.getByRole("button", { name: "Star Hindi" }).click();
  await expect.poll(starredOf).toEqual(["English", "Hindi"]);
  await expect(pop.getByRole("button", { name: "Unstar Hindi" })).toBeVisible();
  await pop.getByRole("button", { name: "Unstar English" }).click();
  await expect.poll(starredOf).toEqual(["Hindi"]);
  // Hindi first in the filter, then a line, English back in its place.
  const names = await pop.locator(".cpr .cn").allTextContents();
  expect(names.slice(0, 2)).toEqual(["All Languages", "Hindi"]);
  expect(names.indexOf("English")).toBeGreaterThan(names.indexOf("Dutch"));
  await pop.getByRole("button", { name: "Done" }).click();
  await expect(picker.locator('optgroup[label="Starred"] option')).toHaveText(["Hindi"]);

  // A client sees the order but can't star.
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const { data } = await c.from("clients").update({ starred_languages: ["French"] }).eq("id", frank.clientId).select("id");
  expect(data ?? []).toEqual([]);
  expect(await starredOf()).toEqual(["Hindi"]);
  // The database keeps to the list.
  const { error } = await admin.from("clients").update({ starred_languages: ["Klingon"] }).eq("id", frank.clientId);
  expect(error?.message).toContain("clients_starred_languages_check");
});

test("Duplicate copies ticked posts with (Copy), the same status, and nothing made for them; a client can't", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const staffId = (await admin.from("users").select("id").eq("email", frank.staffEmail).single()).data!.id;
  await admin
    .from("creatives")
    .update({
      scheduled_at: new Date(Date.now() + 86_400_000).toISOString(),
      language: "Hinglish",
      concept: "The brief's concept.",
      slide_text: ["Text on the image"],
      voiceover: "The VO script.",
      team_user_ids: [staffId],
    })
    .eq("id", frank.creativeId);
  await frank.createCopyVersion(frank.creativeId, 1, { caption: "A caption." });
  await frank.createArtworkVersion(frank.creativeId, 1, "art.png");
  const original = (await admin.from("creatives").select("stage, status_id, scheduled_at, formats, team_user_ids, concept, language").eq("id", frank.creativeId).single()).data!;

  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/projects/${frank.projectId}`);
  await page.getByLabel("Select E2E Test Creative").check({ timeout: 20_000 });
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(page.locator("tr[data-row]", { hasText: "E2E Test Creative (Copy)" })).toHaveCount(1, { timeout: 15_000 });

  const { data: copy } = await admin
    .from("creatives")
    .select("id, stage, status_id, scheduled_at, formats, team_user_ids, concept, language, slide_text, voiceover, approved_at")
    .eq("project_id", frank.projectId)
    .eq("name", "E2E Test Creative (Copy)")
    .single();
  // Kept: status, date, formats, team, brief, language.
  expect({ stage: copy!.stage, status_id: copy!.status_id, scheduled_at: copy!.scheduled_at, formats: copy!.formats, team_user_ids: copy!.team_user_ids, concept: copy!.concept, language: copy!.language }).toEqual(original);
  // Not carried over: Text on Image, VO, caption, artwork.
  expect(copy!.slide_text ?? []).toEqual([]);
  expect(copy!.voiceover).toBeNull();
  expect((await admin.from("copy_versions").select("id").eq("creative_id", copy!.id)).data).toEqual([]);
  expect((await admin.from("creative_versions").select("id").eq("creative_id", copy!.id)).data).toEqual([]);

  // A client can't, by the posts' own rules.
  const c = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });
  await c.auth.signInWithPassword({ email: frank.clientEmail, password: frank.clientPassword });
  const { error } = await c.rpc("duplicate_creatives", { p_creative_ids: [frank.creativeId] });
  expect(error).not.toBeNull();
  expect((await admin.from("creatives").select("id").eq("project_id", frank.projectId).ilike("name", "%(Copy)%")).data).toHaveLength(1);
});

// Detected from the copy by Frank (phase188): asked after a save, never for
// a post whose language is set or with too few words to tell, and so never
// over one someone picked. (The answer itself is Frank's AI, checked by hand
// with a throwaway spec, never here.)
test("saving copy asks Frank for the language; a picked language or too few words is left alone", async ({ page, frank }) => {
  test.setTimeout(120_000);
  const asked: unknown[] = [];
  await page.route("**/api/ai/detect-language", async (r) => {
    asked.push(r.request().postDataJSON());
    await r.fulfill({ json: { skipped: true, reason: "stand_in" } });
  });
  await frank.loginAsStaff(page);
  await page.goto(`${APP_URL}/creatives/${frank.creativeId}`);
  await page.getByRole("button", { name: "Edit", exact: true }).click({ timeout: 20_000 });
  await page.getByRole("tab", { name: "Content" }).click();
  await page.locator('[data-focus="copy"] textarea').first().fill("Christmas bakes are back on the market this week.");
  await page.getByRole("button", { name: /^Save Copy V1/ }).click();
  await expect.poll(() => asked).toEqual([{ creativeId: frank.creativeId }]);
  await page.unroute("**/api/ai/detect-language");

  // The route itself, as the team: no request made, nothing logged.
  const events = async () => (await admin.from("ai_usage_events").select("id").eq("agency_id", frank.agencyId).eq("task", "detect_language")).data!.length;
  await admin.from("creatives").update({ language: "English" }).eq("id", frank.creativeId);
  const set = await (await page.request.post(`${APP_URL}/api/ai/detect-language`, { data: { creativeId: frank.creativeId } })).json();
  expect(set).toMatchObject({ skipped: true, reason: "already_set", language: "English" });
  const short = await frank.createCreativeAtStage(3, "Few Words");
  await frank.createCopyVersion(short, 1, { caption: "Big sale #offer" });
  expect(await (await page.request.post(`${APP_URL}/api/ai/detect-language`, { data: { creativeId: short } })).json()).toMatchObject({ skipped: true, reason: "too_few_words" });
  expect(await events()).toBe(0);
  expect((await admin.from("creatives").select("language").eq("id", short).single()).data!.language).toBeNull();
});
