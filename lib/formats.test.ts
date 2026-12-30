// Run with: node --experimental-strip-types --test lib/formats.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { FORMATS, OFFERED_FORMATS, FORMAT_CATEGORIES, formatById, formatsByCategory, postFormats, formatsLabel, copyFieldsFor, copySummary, copySummaryParts, VIDEO_FORMAT_IDS, hasVideoFormat, frameLimits, expectedContent, categoriesFor, formatsFor, formatsOffLimits, defaultSize, postSize, sizePresets, sizeLabel, hasSize, aspectRatioCss, formatRatio, artworkNoun, copyNoun, storedSlideCount, wordsOnly, onGrid, carouselMaxSlides, isReelFormat, formatKind, CAPTION_VARIANTS, HEADLINE_VARIANTS, copyFieldLabel, copyVariantsNote, hasCopyVariants, opensFullInPhone, withFormat, numberSlides } from "./formats.ts";

test("FORMATS has the prototype's 41 entries, plus Listing Image Set, LinkedIn Text Post and Facebook's carousels and Reel, with Google's 13 specs in place of its 3, 8 Stories, 7 Pins and Other Creative Set", () => {
  assert.equal(FORMATS.length, 72);
});

test("Performance marketing's formats each have a platform: Meta, Google or LinkedIn", () => {
  const ads = formatsByCategory("Performance marketing");
  assert.deepEqual([...new Set(ads.map((f) => f.platform))], ["Meta", "Google", "LinkedIn"]);
  assert.ok(FORMATS.filter((f) => f.category !== "Performance marketing").every((f) => !f.platform));
});

test("Google's formats: their sizes as given, videos with a VO, banners image-only, Search words-only", () => {
  const google = formatsByCategory("Performance marketing").filter((f) => f.platform === "Google");
  assert.equal(google.length, 14);
  assert.deepEqual(defaultSize("g_static_portrait"), { w: 960, h: 1200 });
  assert.deepEqual(defaultSize("g_video_vertical"), { w: 1080, h: 1920 });
  assert.deepEqual(defaultSize("g_large_leaderboard"), { w: 970, h: 90 });
  assert.deepEqual(defaultSize("g_mobile_banner"), { w: 320, h: 50 });
  assert.ok(hasVideoFormat(["g_video_square"]));
  assert.ok(!hasVideoFormat(["g_static_square"]));
  assert.deepEqual(copyFieldsFor(["g_half_page"]), []);
  assert.ok(wordsOnly(["g_rsa"]));
  assert.equal(formatById("g_static_square")!.label, "Google Static – Square");
  assert.equal(formatById("g_static_square")!.short, "Static – Square");
  for (const gone of ["g_display", "g_pmax", "yt_preroll"]) assert.equal(formatById(gone), undefined);
});

test("Listing Image Set: up to 9 square images, as a carousel's slides, with the listing's copy", () => {
  const set = formatById("amz_gallery")!;
  assert.equal(set.category, "Amazon");
  assert.equal(set.aspectRatio, "1:1");
  assert.deepEqual(frameLimits(["amz_gallery"]), { min: 2, max: 9, noun: "Slide" });
  assert.deepEqual(copyFieldsFor(["amz_gallery"]), ["title", "bullets", "description"]);
  assert.deepEqual(expectedContent(["amz_gallery"]), { slides: true, voiceover: false, copy: true, alt: false, artwork: true, imageText: true });
});

test("every id is unique", () => {
  const ids = FORMATS.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
});

test("every format's category is one of FORMAT_CATEGORIES", () => {
  for (const f of FORMATS) {
    assert.ok(
      (FORMAT_CATEGORIES as readonly string[]).includes(f.category),
      `${f.id} has an unlisted category: ${f.category}`,
    );
  }
});

test("every category has at least one format, and formatsByCategory covers all of them", () => {
  let total = 0;
  for (const category of FORMAT_CATEGORIES) {
    const inCategory = formatsByCategory(category);
    assert.ok(inCategory.length > 0, `${category} has no formats`);
    total += inCategory.length;
  }
  assert.equal(total, OFFERED_FORMATS.length);
});

test("formatById finds a known format and returns undefined for an unknown one", () => {
  assert.equal(formatById("ig_feed")?.label, "Instagram Post");
  assert.equal(formatById("not_a_real_format"), undefined);
});

test("several formats: labels joined, copy fields combined once each, older rows fall back", () => {
  assert.equal(formatsLabel(["meta_feed", "ig_feed"]), "Meta Feed Ad + Instagram Post");
  assert.deepEqual(copyFieldsFor(["ig_feed", "meta_feed", "lp"]), [
    "caption", "alt", "primary", "primary_b", "primary_c", "headline", "headline_b", "headline_c", "headline_d", "headline_e",
    "description", "cta", "body",
  ]);
  assert.deepEqual(copyFieldsFor(["ig_story"]), []);
  assert.deepEqual(postFormats({ format: "ig_feed", formats: [] }), ["ig_feed"]);
  assert.deepEqual(postFormats({ format: "meta_feed", formats: ["meta_feed", "ig_feed"] }), ["meta_feed", "ig_feed"]);
});

test("copySummary: every field plain, never labelled, a blank line apart, in the formats' order", () => {
  assert.equal(copySummary({ caption: " Hello " }, ["ig_feed"]), "Hello");
  // Not Alt Text (direct instruction).
  assert.equal(copySummary({ alt: "A bottle", caption: "Hello\n\nMore" }, ["ig_feed"]), "Hello\n\nMore");
  // No field names (direct instruction: no "Primary Text:").
  assert.equal(copySummary({ title: "Hi", description: "Wait for it" }, ["yt_video"]), "Hi\n\nWait for it");
  assert.equal(copySummary({ title: "Wait", headline: "Not this format" }, ["yt_video"]), "Wait");
  // A Reel has no On-screen Hook (direct instruction, 9 Dec 2026): one
  // saved before isn't shown.
  assert.equal(copySummary({ caption: "Hi", hook: "Wait for it" }, ["ig_reel"]), "Hi");
  assert.equal(copySummary({ primary: "Another test" }, ["li_sponsored"]), "Another test");
  assert.equal(copySummary({}, ["ig_feed"]), "");
  assert.deepEqual(copySummaryParts({ description: "Wait", title: "Hello" }, ["yt_video"]), {
    caption: null,
    others: [
      { label: "Title", text: "Hello" },
      { label: "Description", text: "Wait" },
    ],
  });
});

test("a post has a VO when any of its formats is video (phase88)", () => {
  for (const id of VIDEO_FORMAT_IDS) assert.ok(formatById(id), `${id} is a real format`);
  assert.equal(hasVideoFormat(["ig_reel"]), true);
  assert.equal(hasVideoFormat(["ig_feed", "yt_short"]), true);
  assert.equal(hasVideoFormat(["ig_feed", "ig_carousel"]), false);
  assert.equal(hasVideoFormat([]), false);
});

test("frameLimits: a carousel's slides, a story's stories, or a single piece", () => {
  assert.deepEqual(frameLimits(["ig_carousel"]), { min: 2, max: 20, noun: "Slide" });
  assert.deepEqual(frameLimits(["meta_carousel", "ig_carousel"]), { min: 2, max: 10, noun: "Slide" });
  for (const id of ["ig_story", "fb_story", "wa_status"]) assert.deepEqual(frameLimits([id]), { min: 1, max: 20, noun: "Story" });
  // A carousel among them wins.
  assert.deepEqual(frameLimits(["ig_story", "ig_carousel"]), { min: 2, max: 20, noun: "Slide" });
  // A story among single pieces still makes it a set.
  assert.deepEqual(frameLimits(["ig_feed", "ig_story"]), { min: 1, max: 20, noun: "Story" });
  assert.equal(frameLimits(["ig_feed"]), null);
  // The Stories ad has its own copy and stays a single piece.
  assert.equal(frameLimits(["meta_story"]), null);
});

test("expectedContent: what a post's formats call for, so the table can say Pending", () => {
  assert.deepEqual(expectedContent(["ig_feed"]), { slides: false, voiceover: false, copy: true, alt: true, artwork: true, imageText: true });
  assert.deepEqual(expectedContent(["ig_carousel"]).slides, true);
  // A story counts as video, so it has a VO, as in the New Post window.
  assert.deepEqual(expectedContent(["ig_story"]), { slides: true, voiceover: true, copy: false, alt: false, artwork: true, imageText: true });
  assert.equal(expectedContent(["ig_reel"]).voiceover, true);
  assert.deepEqual(expectedContent(["amz_main"]), { slides: false, voiceover: false, copy: false, alt: false, artwork: true, imageText: true });
});

test("LinkedIn Text Post: words only, a caption and nothing to upload or size", () => {
  const li = formatById("li_text")!;
  assert.equal(li.label, "LinkedIn Text Post");
  assert.equal(li.category, "Social — organic");
  assert.deepEqual(copyFieldsFor(["li_text"]), ["caption"]);
  assert.equal(hasSize("li_text"), false);
  assert.equal(frameLimits(["li_text"]), null);
  assert.deepEqual(expectedContent(["li_text"]), { slides: false, voiceover: false, copy: true, alt: false, artwork: false, imageText: false });
  assert.equal(wordsOnly(["li_text"]), true);
  // Beside a format with artwork, the post has artwork.
  assert.equal(wordsOnly(["li_text", "li_image"]), false);
  assert.equal(expectedContent(["li_text", "li_image"]).artwork, true);
  assert.equal(wordsOnly([]), false);
});

test("a Content Planner offers social and performance formats, a Project the rest and social, both Other Creative", () => {
  const planner = formatsFor("scheduled").map((f) => f.category);
  const other = formatsFor("continuous").map((f) => f.category);
  assert.deepEqual([...new Set(planner)], ["Social — organic", "Performance marketing", "General"]);
  assert.deepEqual([...new Set(other)], ["Social — organic", "Amazon", "Email and messaging", "Web and print", "General"]);
  // Every format is offered somewhere, but the retired.
  const offered = new Set([...formatsFor("scheduled"), ...formatsFor("continuous")].map((f) => f.id));
  assert.equal(offered.size, OFFERED_FORMATS.length);
  // A project of unknown kind is treated as a Content Planner, as elsewhere.
  assert.deepEqual(categoriesFor(null), categoriesFor("scheduled"));
});

test("Other Creative Set: 2 to 20 images, in every kind of project, with Other Creative's notes", () => {
  for (const d of ["scheduled", "continuous"] as const) assert.ok(formatsFor(d).some((f) => f.id === "general_set"));
  assert.deepEqual(frameLimits(["general_set"]), { min: 2, max: 20, noun: "Slide" });
  assert.equal(artworkNoun(["general_set"]), "Creatives");
  assert.deepEqual(copyFieldsFor(["general_set"]), copyFieldsFor(["general"]));
  assert.equal(defaultSize("general_set"), null);
  assert.deepEqual(withFormat(["general", "print"], "general_set"), ["general_set", "print"]);
  assert.deepEqual(withFormat(["general_set"], "general"), ["general"]);
  assert.deepEqual(withFormat(["general"], "print"), ["general", "print"]);
});

test("formatsOffLimits: a post's formats its project no longer offers", () => {
  assert.deepEqual(formatsOffLimits(["meta_feed", "amz_main", "general"], "continuous"), ["meta_feed"]);
  assert.deepEqual(formatsOffLimits(["ig_feed", "general"], "scheduled"), []);
});

test("each format's default size keeps the shape it had before sizes (phase139)", () => {
  for (const f of FORMATS) {
    const m = f.aspectRatio.match(/^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/);
    if (!m) continue;
    const size = defaultSize(f.id);
    assert.ok(size, `${f.id} has a ratio but no default size`);
    const was = Number(m[1]) / Number(m[2]);
    assert.ok(Math.abs(size!.w / size!.h - was) / was < 0.02, `${f.id}: ${size!.w}×${size!.h} isn't ${f.aspectRatio}`);
  }
});

test("a post's chosen size wins over the default, per format; none falls back to square", () => {
  // 3:4 by default (24 Nov 2026, the user's Instagram guide).
  assert.deepEqual(postSize("ig_feed"), { w: 1080, h: 1440 });
  assert.deepEqual(postSize("ig_feed", { ig_feed: { w: 1080, h: 1080 } }), { w: 1080, h: 1080 });
  assert.deepEqual(postSize("li_image", { ig_feed: { w: 1080, h: 1080 } }), { w: 1200, h: 627 });
  assert.equal(aspectRatioCss("ig_feed", { ig_feed: { w: 1080, h: 566 } }), "1080 / 566");
  assert.equal(aspectRatioCss("packaging"), "1 / 1");
  assert.equal(aspectRatioCss(null), "1 / 1");
  assert.equal(formatRatio("ig_reel"), 1080 / 1920);
  // Text-only formats have no size; the rest do, even with no default.
  assert.equal(hasSize("sms"), false);
  assert.equal(hasSize("packaging"), true);
  assert.deepEqual(sizePresets("packaging"), []);
});

test("sizeLabel names the shape", () => {
  assert.equal(sizeLabel({ w: 1080, h: 1350 }), "1080 × 1350 · 4:5");
  assert.equal(sizeLabel({ w: 2480, h: 3508 }), "2480 × 3508 · A4");
  assert.equal(sizeLabel({ w: 1200, h: 627 }), "1200 × 627 · 1.91:1");
  assert.equal(sizeLabel({ w: 1000, h: 2100 }), "1000 × 2100 · 10:21");
  assert.equal(sizeLabel({ w: 160, h: 600 }), "160 × 600 · 4:15");
  assert.equal(sizeLabel({ w: 1080, h: 566 }), "1080 × 566 · 1.91:1");
});

test("a post's artwork and words are named by its formats on buttons", () => {
  assert.equal(artworkNoun(["ig_reel"]), "Video");
  assert.equal(artworkNoun(["li_video", "ig_feed"]), "Video");
  assert.equal(artworkNoun(["ig_carousel"]), "Creatives");
  assert.equal(artworkNoun(["ig_story"], 3), "Creatives");
  assert.equal(artworkNoun(["ig_story"], 1), "Video");
  assert.equal(artworkNoun(["ig_feed"]), "Creative");
  assert.equal(copyNoun(["ig_feed"]), "Caption");
  assert.equal(copyNoun(["meta_carousel"]), "Copy");
});

test("a single story is saved with no count; a set keeps its number", () => {
  assert.equal(storedSlideCount(1), null);
  assert.equal(storedSlideCount(null), null);
  assert.equal(storedSlideCount(undefined), null);
  assert.equal(storedSlideCount(2), 2);
  assert.equal(storedSlideCount(20), 20);
});

test("Stories aren't on the grid; a post that's also on the feed is", () => {
  assert.equal(onGrid(["ig_story"]), false);
  assert.equal(onGrid(["fb_story", "wa_status"]), false);
  assert.equal(onGrid(["meta_story"]), false);
  assert.equal(onGrid(["ig_feed", "ig_story"]), true);
  assert.equal(onGrid(["ig_reel"]), true);
  assert.equal(onGrid([]), true);
});

test("Facebook's carousels hold up to 10 slides, its Reel and Video Carousel are video", () => {
  assert.equal(carouselMaxSlides(["fb_carousel"]), 10);
  assert.equal(carouselMaxSlides(["fb_video_carousel"]), 10);
  assert.equal(carouselMaxSlides(["fb_reel"]), null);
  assert.equal(hasVideoFormat(["fb_reel"]), true);
  assert.equal(hasVideoFormat(["fb_video_carousel"]), true);
  assert.equal(hasVideoFormat(["fb_carousel"]), false);
  assert.equal(isReelFormat("fb_reel"), true);
  assert.equal(artworkNoun(["fb_video_carousel"]), "Creatives");
});

test("formatKind — Stories are both, video formats video, the rest static", () => {
  assert.equal(formatKind("ig_story"), "both");
  assert.equal(formatKind("wa_status"), "both");
  assert.equal(formatKind("ig_reel"), "video");
  assert.equal(formatKind("yt_video"), "video");
  assert.equal(formatKind("fb_video_carousel"), "video");
  assert.equal(formatKind("ig_carousel"), "static");
  assert.equal(formatKind("ig_feed"), "static");
  assert.equal(formatKind("packaging"), "static");
});

test("a Meta ad's caption and headline variants: A is its Primary Text and Headline", () => {
  assert.equal(hasCopyVariants(["meta_feed"]), true);
  assert.equal(hasCopyVariants(["meta_story", "ig_feed"]), true);
  assert.equal(hasCopyVariants(["li_sponsored"]), false);
  // 3 captions and 5 headlines unless the ad asks for others (phase224).
  assert.deepEqual(copyFieldsFor(["meta_story"]), [...CAPTION_VARIANTS.slice(0, 3), ...HEADLINE_VARIANTS.slice(0, 5), "cta"]);
  assert.deepEqual(copyFieldsFor(["meta_story"], { captions: 1, headlines: 7 }), ["primary", ...HEADLINE_VARIANTS.slice(0, 7), "cta"]);
  assert.deepEqual(copyFieldsFor(["meta_feed"], { captions: 10, headlines: 10 }).filter((k) => k.startsWith("primary")).at(-1), "primary_j");
  assert.equal(copyFieldLabel("primary_j", ["meta_feed"]), "Caption J");
  assert.equal(copyFieldLabel("headline_f", ["meta_feed"]), "Headline F");
  // A summary shows every one written unless told the ad's counts.
  assert.deepEqual(copySummaryParts({ primary: "A", primary_e: "E" }, ["meta_feed"]).others.map((o) => o.label), ["Primary Text", "Caption E"]);
  assert.deepEqual(copySummaryParts({ primary: "A", primary_e: "E" }, ["meta_feed"], { captions: 2, headlines: 1 }).others.map((o) => o.label), ["Primary Text"]);
  assert.equal(copyFieldLabel("primary", ["meta_feed"]), "Caption A");
  assert.equal(copyFieldLabel("primary_c", ["meta_feed"]), "Caption C");
  assert.equal(copyFieldLabel("headline", ["meta_carousel"]), "Headline A");
  assert.equal(copyFieldLabel("headline_e", ["meta_carousel"]), "Headline E");
  // Elsewhere, as they were.
  assert.equal(copyFieldLabel("primary", ["li_sponsored"]), "Primary Text");
  assert.equal(copyFieldLabel("headline", ["g_rsa"]), "Headline");
});

test("Frank's note on a Meta ad's variants: only once there's more than A", () => {
  assert.equal(copyVariantsNote(["meta_feed"], { primary: "Only A" }), null);
  assert.match(copyVariantsNote(["meta_feed"], { primary: "A", headline_c: "C" }) ?? "", /alternative versions/);
  assert.equal(copyVariantsNote(["ig_feed"], { primary_b: "B" }), null);
  assert.equal(copyVariantsNote(["meta_story"], null), null);
});

test("a video opens filling the phone for a Reel and a Meta ad, not a feed post", () => {
  for (const id of ["ig_reel", "fb_reel", "yt_short", "meta_story", "meta_feed", "meta_carousel"]) assert.equal(opensFullInPhone(id), true, id);
  for (const id of ["ig_feed", "fb_feed", "li_video", "yt_video", null]) assert.equal(opensFullInPhone(id), false, String(id));
});

// Decided directly, 23 Dec 2026: Stories and Pins by what they're made of,
// in place of the plain Story and Pin.
test("Stories: single stills and videos, and series of 2 to 20, under each platform", () => {
  for (const p of ["ig", "fb"]) {
    for (const id of [`${p}_story_static`, `${p}_story_video`]) assert.equal(frameLimits([id]), null, id);
    for (const id of [`${p}_series_static`, `${p}_series_mixed`]) assert.deepEqual(frameLimits([id]), { min: 2, max: 20, noun: "Story" }, id);
    assert.deepEqual([`${p}_story_static`, `${p}_story_video`, `${p}_series_static`, `${p}_series_mixed`].map(formatKind), ["static", "video", "static", "both"]);
    assert.equal(hasVideoFormat([`${p}_story_static`]), false);
    assert.equal(hasVideoFormat([`${p}_series_static`]), false);
    assert.equal(hasVideoFormat([`${p}_series_mixed`]), true);
    assert.equal(onGrid([`${p}_story_static`, `${p}_series_mixed`]), false);
  }
  assert.equal(artworkNoun(["ig_story_static"]), "Creative");
  assert.equal(artworkNoun(["ig_story_video"]), "Video");
  assert.equal(artworkNoun(["ig_series_static"]), "Creatives");
  // The same post on both platforms.
  assert.deepEqual(frameLimits(["ig_series_static", "fb_series_static"]), { min: 2, max: 20, noun: "Story" });
});

test("Pins: seven kinds, each a Pin's shape and words, the video ones video", () => {
  const pins = formatsFor("scheduled").filter((f) => f.id.startsWith("pin"));
  assert.deepEqual(pins.map((f) => f.label), [
    "Pinterest Abstract Product Static",
    "Pinterest Model Static",
    "Pinterest Product Static",
    "Pinterest Model Video",
    "Pinterest Product Video",
    "Pinterest Mix Media Video",
    "Pinterest Mix Media Static",
  ]);
  for (const f of pins) {
    assert.deepEqual(f.copyFields, ["title", "description"]);
    assert.deepEqual(defaultSize(f.id), { w: 1000, h: 1500 });
    assert.equal(formatKind(f.id), f.label.endsWith("Video") ? "video" : "static");
  }
});

test("the retired Story and Pin are kept on a post, and never offered", () => {
  for (const id of ["ig_story", "fb_story", "pin"]) {
    assert.ok(formatById(id));
    assert.ok(!formatsFor("scheduled").some((f) => f.id === id));
    assert.deepEqual(formatsOffLimits([id], "scheduled"), [id]);
  }
});

test("slides are numbered only when there's more than one", () => {
  assert.equal(numberSlides(["Big sale"], null), false);
  assert.equal(numberSlides(["Big sale", ""], null), false);
  assert.equal(numberSlides([], undefined), false);
  assert.equal(numberSlides(["Big sale"], 3), true);
  assert.equal(numberSlides(["", "Half off"], null), true);
});
