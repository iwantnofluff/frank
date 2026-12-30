// The format catalog: the 41 formats ported from the prototype's FORMATS object
// (frank-prototype.html). Application data, not a schema decision — the
// format_directions table's own comment already says the format list
// "lives in application data, not the database." creatives.format still
// stores the key (id below), never the label — matches that column's own
// comment, and deliberately diverges from the prototype's own save
// handler, which stores the label instead.
export interface FormatDefinition {
  id: string;
  category: string;
  label: string;
  aspectRatio: string;
  // Which copy_versions.fields keys this format actually uses — also
  // ported from the prototype's own FORMATS object (its `copy` array),
  // not invented here. copy_versions.fields is a plain jsonb object, so
  // no schema change was needed to support this — only which keys the UI
  // renders and drafts for changes per format. An empty array is real
  // data, not a gap: Instagram Story, Facebook Story, WhatsApp Status,
  // the Amazon image-only listings, Presentation Slide and Packaging all
  // have nothing beyond Text on Image (already a separate, brief-level
  // field, not part of this list).
  copyFields: string[];
  // An ad's platform (decided directly, 12 Dec 2026): Performance
  // marketing's formats are listed under Meta, Google and LinkedIn.
  platform?: string;
  // Its name under that heading, when its own label starts with the
  // platform ("Static – Square" for "Google Static – Square").
  short?: string;
  // Google's campaign types it serves, as given.
  campaigns?: string;
  // Replaced by others (decided directly, 23 Dec 2026): never offered, and
  // kept only on the posts already in it until someone picks another.
  retired?: boolean;
}

// A Meta ad's caption and headline variants, as copy fields: A is the
// Primary Text and Headline (decided directly, 11 Dec 2026). As many as
// the ad's Brief asks for (phase224, decided directly, 17 Dec 2026): 3
// captions and 5 headlines to start, each up to 10.
export const VARIANT_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J"] as const;
export const CAPTION_VARIANTS = VARIANT_LETTERS.map((l, i) => (i === 0 ? "primary" : `primary_${l.toLowerCase()}`));
export const HEADLINE_VARIANTS = VARIANT_LETTERS.map((l, i) => (i === 0 ? "headline" : `headline_${l.toLowerCase()}`));
export interface VariantCounts {
  captions: number;
  headlines: number;
}
export const DEFAULT_VARIANT_COUNTS: VariantCounts = { captions: 3, headlines: 5 };
// A new ad's, from 17 Dec 2026 (phase226, decided directly): one of each,
// more added in its Brief. Posts made before keep theirs.
export const NEW_POST_VARIANT_COUNTS: VariantCounts = { captions: 1, headlines: 1 };
export const MAX_VARIANTS = VARIANT_LETTERS.length;
const ALL_VARIANTS: VariantCounts = { captions: MAX_VARIANTS, headlines: MAX_VARIANTS };
// A post's own, from its row (caption_count, headline_count).
export function variantCountsOf(c: { caption_count?: number | null; headline_count?: number | null } | null | undefined): VariantCounts {
  return {
    captions: c?.caption_count ?? DEFAULT_VARIANT_COUNTS.captions,
    headlines: c?.headline_count ?? DEFAULT_VARIANT_COUNTS.headlines,
  };
}
// Whether a post's formats take them.
export function hasCopyVariants(ids: string[]): boolean {
  return ids.some((id) => formatById(id)?.copyFields.includes("primary_b"));
}
// A copy field's name for a post: on a Meta ad, its Primary Text and
// Headline are Caption A and Headline A, beside their B, C…
export function copyFieldLabel(key: string, ids: string[]): string {
  if (hasCopyVariants(ids)) {
    if (key === "primary") return "Caption A";
    if (key === "headline") return "Headline A";
  }
  return COPY_FIELD_LABELS[key] ?? key;
}

// For Frank, beside a Meta ad's copy once it has more than one caption or
// headline (decided directly, 11 Dec 2026): they're alternatives Meta
// shows in rotation, each to be judged, and written, on its own.
export function copyVariantsNote(ids: string[], fields: Record<string, string> | null | undefined): string | null {
  if (!hasCopyVariants(ids) || !fields) return null;
  const written = [...CAPTION_VARIANTS.slice(1), ...HEADLINE_VARIANTS.slice(1)].some((k) => !!fields[k]?.trim());
  if (!written) return null;
  return "Its captions (Caption A, B and on) are alternative versions of this ad's primary text, and its headlines (Headline A, B and on) of its headline: Meta shows them in rotation to find which works best. Judge each on its own as a complete ad with the others, and say which caption or headline each point is about.";
}

// Key -> human label, ported verbatim from the prototype's COPYLBL.
export const COPY_FIELD_LABELS: Record<string, string> = {
  caption: "Caption",
  alt: "Alt Text",
  hook: "On-screen Hook",
  title: "Title",
  bullets: "Bullet Points",
  description: "Description",
  primary: "Primary Text",
  // A Meta ad's variants (decided directly, 11 Dec 2026): Caption A is its
  // Primary Text and Headline A its Headline (copyFieldLabel).
  ...Object.fromEntries(CAPTION_VARIANTS.slice(1).map((k, i) => [k, `Caption ${VARIANT_LETTERS[i + 1]}`])),
  headline: "Headline",
  ...Object.fromEntries(HEADLINE_VARIANTS.slice(1).map((k, i) => [k, `Headline ${VARIANT_LETTERS[i + 1]}`])),
  cta: "Call to Action",
  body: "Body Copy",
  subject: "Subject Line",
  preview: "Preview Text",
  notes: "Notes",
};

// Category order matches the prototype's FORMATS object, since that's the
// order a Content Type select should offer them in.
export const FORMAT_CATEGORIES = [
  "Social — organic",
  "Performance marketing",
  "Amazon",
  "Email and messaging",
  "Web and print",
  "General",
] as const;

export const FORMATS: FormatDefinition[] = [
  // Social — organic
  { id: "ig_feed", category: "Social — organic", label: "Instagram Post", aspectRatio: "3:4", copyFields: ["caption", "alt"] },
  { id: "ig_carousel", category: "Social — organic", label: "Instagram Carousel", aspectRatio: "3:4", copyFields: ["caption", "alt"] },
  // No On-screen Hook (direct instruction, 9 Dec 2026): a Reel's words on
  // screen are its Text on Image.
  { id: "ig_reel", category: "Social — organic", label: "Instagram Reel", aspectRatio: "9:16", copyFields: ["caption"] },
  // Stories by what they're made of (decided directly, 23 Dec 2026): a
  // single still or video, or a series of 2 to 20. The plain Story before
  // them is retired.
  { id: "ig_story_static", category: "Social — organic", label: "Instagram Static Story", aspectRatio: "9:16", copyFields: [] },
  { id: "ig_story_video", category: "Social — organic", label: "Instagram Video Story", aspectRatio: "9:16", copyFields: [] },
  { id: "ig_series_static", category: "Social — organic", label: "Instagram Series - Static", aspectRatio: "9:16", copyFields: [] },
  { id: "ig_series_mixed", category: "Social — organic", label: "Instagram Series - Video/Static", aspectRatio: "9:16", copyFields: [] },
  { id: "ig_story", category: "Social — organic", label: "Instagram Story", aspectRatio: "9:16", copyFields: [], retired: true },
  { id: "fb_feed", category: "Social — organic", label: "Facebook Post", aspectRatio: "1.91:1", copyFields: ["caption"] },
  // Facebook's carousels and Reel (direct instruction, 27 Nov 2026). Not in
  // the prototype. A Video Carousel is a carousel whose slides are videos.
  { id: "fb_carousel", category: "Social — organic", label: "Facebook Carousel", aspectRatio: "1:1", copyFields: ["caption"] },
  { id: "fb_video_carousel", category: "Social — organic", label: "Facebook Video Carousel", aspectRatio: "1:1", copyFields: ["caption"] },
  { id: "fb_reel", category: "Social — organic", label: "Facebook Reel", aspectRatio: "9:16", copyFields: ["caption"] },
  { id: "fb_story_static", category: "Social — organic", label: "Facebook Static Story", aspectRatio: "9:16", copyFields: [] },
  { id: "fb_story_video", category: "Social — organic", label: "Facebook Video Story", aspectRatio: "9:16", copyFields: [] },
  { id: "fb_series_static", category: "Social — organic", label: "Facebook Series - Static", aspectRatio: "9:16", copyFields: [] },
  { id: "fb_series_mixed", category: "Social — organic", label: "Facebook Series - Video/Static", aspectRatio: "9:16", copyFields: [] },
  { id: "fb_story", category: "Social — organic", label: "Facebook Story", aspectRatio: "9:16", copyFields: [], retired: true },
  { id: "li_image", category: "Social — organic", label: "LinkedIn Single Image", aspectRatio: "1.91:1", copyFields: ["caption"] },
  { id: "li_doc", category: "Social — organic", label: "LinkedIn Carousel (Document)", aspectRatio: "1:1", copyFields: ["caption"] },
  { id: "li_video", category: "Social — organic", label: "LinkedIn Video", aspectRatio: "16:9", copyFields: ["caption"] },
  // Words only (direct instruction): no image, video or document.
  { id: "li_text", category: "Social — organic", label: "LinkedIn Text Post", aspectRatio: "—", copyFields: ["caption"] },
  { id: "yt_video", category: "Social — organic", label: "YouTube Video", aspectRatio: "16:9", copyFields: ["title", "description"] },
  { id: "yt_short", category: "Social — organic", label: "YouTube Short", aspectRatio: "9:16", copyFields: ["title"] },
  { id: "yt_thumb", category: "Social — organic", label: "YouTube Thumbnail", aspectRatio: "16:9", copyFields: ["title"] },
  { id: "wa_status", category: "Social — organic", label: "WhatsApp Status", aspectRatio: "9:16", copyFields: [] },
  // Pins by what they show (direct instruction, 23 Dec 2026), as named in
  // the user's own planner. The plain Pin before them is retired.
  { id: "pin_abstract_static", category: "Social — organic", label: "Pinterest Abstract Product Static", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin_model_static", category: "Social — organic", label: "Pinterest Model Static", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin_product_static", category: "Social — organic", label: "Pinterest Product Static", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin_model_video", category: "Social — organic", label: "Pinterest Model Video", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin_product_video", category: "Social — organic", label: "Pinterest Product Video", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin_mix_video", category: "Social — organic", label: "Pinterest Mix Media Video", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin_mix_static", category: "Social — organic", label: "Pinterest Mix Media Static", aspectRatio: "2:3", copyFields: ["title", "description"] },
  { id: "pin", category: "Social — organic", label: "Pinterest Pin", aspectRatio: "2:3", copyFields: ["title", "description"], retired: true },

  // Performance marketing
  // Meta's ads take several captions and headlines (decided directly, 11
  // Dec 2026): Caption A–C and Headline A–E, A being the Primary Text and
  // Headline every Meta ad had.
  { id: "meta_feed", category: "Performance marketing", platform: "Meta", label: "Meta Feed Ad", aspectRatio: "4:5", copyFields: [...CAPTION_VARIANTS, ...HEADLINE_VARIANTS, "description", "cta"] },
  { id: "meta_story", category: "Performance marketing", platform: "Meta", label: "Meta Stories / Reels Ad", aspectRatio: "9:16", copyFields: [...CAPTION_VARIANTS, ...HEADLINE_VARIANTS, "cta"] },
  { id: "meta_carousel", category: "Performance marketing", platform: "Meta", label: "Meta Carousel Ad", aspectRatio: "4:5", copyFields: [...CAPTION_VARIANTS, ...HEADLINE_VARIANTS, "cta"] },
  // Google Ads' common creative specs and display banner sizes (given
  // directly, 12 Dec 2026), in place of Display Banner, Performance Max
  // Asset Group and YouTube Pre-roll / Bumper, which no post had used. A
  // Responsive Search Ad is words alone.
  { id: "g_static_square", category: "Performance marketing", platform: "Google", label: "Google Static – Square", short: "Static – Square", aspectRatio: "1:1", campaigns: "Display, Demand Gen, Performance Max, Search image assets", copyFields: ["headline", "description", "cta"] },
  { id: "g_static_landscape", category: "Performance marketing", platform: "Google", label: "Google Static – Landscape", short: "Static – Landscape", aspectRatio: "1.91:1", campaigns: "Display, Demand Gen, Performance Max, Search image assets", copyFields: ["headline", "description", "cta"] },
  { id: "g_static_portrait", category: "Performance marketing", platform: "Google", label: "Google Static – Portrait", short: "Static – Portrait", aspectRatio: "4:5", campaigns: "Demand Gen, Performance Max", copyFields: ["headline", "description", "cta"] },
  { id: "g_video_landscape", category: "Performance marketing", platform: "Google", label: "Google Video – Landscape", short: "Video – Landscape", aspectRatio: "16:9", campaigns: "Demand Gen, Performance Max, Video", copyFields: ["headline", "description", "cta"] },
  { id: "g_video_square", category: "Performance marketing", platform: "Google", label: "Google Video – Square", short: "Video – Square", aspectRatio: "1:1", campaigns: "Demand Gen, Performance Max, Video", copyFields: ["headline", "description", "cta"] },
  { id: "g_video_vertical", category: "Performance marketing", platform: "Google", label: "Google Video – Vertical", short: "Video – Vertical", aspectRatio: "9:16", campaigns: "Demand Gen, Performance Max, Video", copyFields: ["headline", "description", "cta"] },
  { id: "g_medium_rectangle", category: "Performance marketing", platform: "Google", label: "Google Medium Rectangle", short: "Medium Rectangle", aspectRatio: "6:5", campaigns: "Display", copyFields: [] },
  { id: "g_large_rectangle", category: "Performance marketing", platform: "Google", label: "Google Large Rectangle", short: "Large Rectangle", aspectRatio: "6:5", campaigns: "Display", copyFields: [] },
  { id: "g_leaderboard", category: "Performance marketing", platform: "Google", label: "Google Leaderboard", short: "Leaderboard", aspectRatio: "8.09:1", campaigns: "Display", copyFields: [] },
  { id: "g_large_leaderboard", category: "Performance marketing", platform: "Google", label: "Google Large Leaderboard", short: "Large Leaderboard", aspectRatio: "10.78:1", campaigns: "Display", copyFields: [] },
  { id: "g_wide_skyscraper", category: "Performance marketing", platform: "Google", label: "Google Wide Skyscraper", short: "Wide Skyscraper", aspectRatio: "4:15", campaigns: "Display", copyFields: [] },
  { id: "g_half_page", category: "Performance marketing", platform: "Google", label: "Google Half Page", short: "Half Page", aspectRatio: "1:2", campaigns: "Display", copyFields: [] },
  { id: "g_mobile_banner", category: "Performance marketing", platform: "Google", label: "Google Mobile Banner", short: "Mobile Banner", aspectRatio: "6.4:1", campaigns: "Display", copyFields: [] },
  { id: "g_rsa", category: "Performance marketing", platform: "Google", label: "Google Responsive Search Ad", short: "Responsive Search Ad", aspectRatio: "—", campaigns: "Search", copyFields: ["headline", "description"] },
  { id: "li_sponsored", category: "Performance marketing", platform: "LinkedIn", label: "LinkedIn Sponsored Content", aspectRatio: "1.91:1", copyFields: ["primary", "headline", "cta"] },

  // Amazon. Storefront Tile, Email Header Banner, Website Banner, Hoarding
  // and Print have no copy of their own (decided directly, 10 Nov 2026): the
  // asset is the whole of it, and any words on it go in Text on Image.
  { id: "apl_module", category: "Amazon", label: "A+ Content Module", aspectRatio: "1.6:1", copyFields: ["headline", "body"] },
  { id: "apl_premium", category: "Amazon", label: "A+ Premium Module", aspectRatio: "2.4:1", copyFields: ["headline", "body"] },
  { id: "amz_main", category: "Amazon", label: "Listing Main Image", aspectRatio: "1:1", copyFields: [] },
  { id: "amz_info", category: "Amazon", label: "Listing Infographic", aspectRatio: "1:1", copyFields: [] },
  // A product page's image gallery (direct instruction: a listing has several
  // images, updated together with its text): up to 9 square images, a
  // carousel's slides, with the listing's own copy. Not in the prototype.
  { id: "amz_gallery", category: "Amazon", label: "Listing Image Set", aspectRatio: "1:1", copyFields: ["title", "bullets", "description"] },
  { id: "amz_sb", category: "Amazon", label: "Sponsored Brands Banner", aspectRatio: "1.91:1", copyFields: ["headline"] },
  { id: "amz_store", category: "Amazon", label: "Storefront Tile", aspectRatio: "2:1", copyFields: [] },

  // Email and messaging
  { id: "em_full", category: "Email and messaging", label: "Email Campaign", aspectRatio: "—", copyFields: ["subject", "preview", "body"] },
  { id: "em_banner", category: "Email and messaging", label: "Email Header Banner", aspectRatio: "3:1", copyFields: [] },
  { id: "wa_broadcast", category: "Email and messaging", label: "WhatsApp Broadcast", aspectRatio: "1:1", copyFields: ["body"] },
  { id: "sms", category: "Email and messaging", label: "SMS", aspectRatio: "—", copyFields: ["body"] },
  { id: "push", category: "Email and messaging", label: "Push Notification", aspectRatio: "—", copyFields: ["title", "body"] },

  // Web and print
  { id: "lp", category: "Web and print", label: "Landing Page", aspectRatio: "—", copyFields: ["headline", "body", "cta"] },
  { id: "web_hero", category: "Web and print", label: "Website Banner / Hero", aspectRatio: "2.4:1", copyFields: [] },
  { id: "blog", category: "Web and print", label: "Blog Header", aspectRatio: "16:9", copyFields: ["title"] },
  { id: "deck", category: "Web and print", label: "Presentation Slide", aspectRatio: "16:9", copyFields: [] },
  { id: "ooh", category: "Web and print", label: "Hoarding / OOH", aspectRatio: "varies", copyFields: [] },
  { id: "print", category: "Web and print", label: "Print — Flyer or Poster", aspectRatio: "varies", copyFields: [] },
  { id: "packaging", category: "Web and print", label: "Packaging", aspectRatio: "varies", copyFields: [] },

  // General
  { id: "general", category: "General", label: "Other Creative", aspectRatio: "—", copyFields: ["notes"] },
  // Several images in one (direct instruction, 29 Dec 2026).
  { id: "general_set", category: "General", label: "Other Creative Set", aspectRatio: "—", copyFields: ["notes"] },
];

// Formats that go out as video, so a post in any of them has a VO
// (voiceover) script (phase88, direct instruction: video formats only).
export const VIDEO_FORMAT_IDS = new Set([
  "ig_reel",
  "ig_story",
  "fb_story",
  "ig_story_video",
  "fb_story_video",
  "ig_series_mixed",
  "fb_series_mixed",
  "pin_model_video",
  "pin_product_video",
  "pin_mix_video",
  "fb_reel",
  "fb_video_carousel",
  "li_video",
  "yt_video",
  "yt_short",
  "wa_status",
  "meta_story",
  "g_video_landscape",
  "g_video_square",
  "g_video_vertical",
]);

// Formats shown full screen, one frame at a time (direct instruction: a
// Story's artwork was cut off in the review's phone): drawn as Instagram
// draws a story, the artwork filling the screen with the account over it,
// rather than as a feed post with a header, likes and caption.
export const STORY_FORMAT_IDS = new Set([
  "ig_story",
  "ig_story_static",
  "ig_story_video",
  "ig_series_static",
  "ig_series_mixed",
  "fb_story",
  "fb_story_static",
  "fb_story_video",
  "fb_series_static",
  "fb_series_mixed",
  "wa_status",
  "meta_story",
]);

// Stories that can be a still or a video: those that don't say which, and
// a series of both.
export const EITHER_STORY_IDS = new Set(["ig_story", "fb_story", "wa_status", "meta_story", "ig_series_mixed", "fb_series_mixed"]);

export function isStoryFormat(id: string | null | undefined): boolean {
  return !!id && STORY_FORMAT_IDS.has(id);
}

// On the grid (direct instruction: Stories are never on the feed, so never
// in its grid): any post with a format that isn't a Story, or none yet. A
// post made for a feed and a Story is on the grid. Matches
// get_shared_review_feed (phase164, phase235).
export function onGrid(ids: string[]): boolean {
  return ids.length === 0 || ids.some((id) => !STORY_FORMAT_IDS.has(id));
}

// Reels and their like (direct instruction): full-screen vertical video,
// whose player gets a full-screen button.
const REEL_FORMAT_IDS = new Set(["ig_reel", "fb_reel", "yt_short", "meta_story"]);
export function isReelFormat(id: string | null | undefined): boolean {
  return !!id && REEL_FORMAT_IDS.has(id);
}

// A video that opens filling the phone, with its Expand and Collapse: a
// Reel's, and a Meta ad's (direct instruction, 11 Dec 2026: an ad plays
// full screen when opened, as a Reel does).
export function opensFullInPhone(id: string | null | undefined): boolean {
  return isReelFormat(id) || id === "meta_feed" || id === "meta_carousel";
}

// What a format is for the tables' colours and the Video or Static filter
// (direct instruction, 3 Dec 2026): a Story that can be a still or a
// video is both (Frank's orange); a format that goes out as video is
// video (green); everything else is static (rust).
export type FormatKind = "video" | "static" | "both";
export function formatKind(id: string): FormatKind {
  if (EITHER_STORY_IDS.has(id)) return "both";
  return VIDEO_FORMAT_IDS.has(id) ? "video" : "static";
}

export function hasVideoFormat(ids: string[]): boolean {
  return ids.some((id) => VIDEO_FORMAT_IDS.has(id));
}

export function formatById(id: string): FormatDefinition | undefined {
  return FORMATS.find((f) => f.id === id);
}

// The formats that can be picked: all but the retired.
export const OFFERED_FORMATS = FORMATS.filter((f) => !f.retired);

export function formatsByCategory(category: string): FormatDefinition[] {
  return OFFERED_FORMATS.filter((f) => f.category === category);
}

// A post's formats with one more ticked. Other Creative and its Set are one
// image or several, never both, so either takes the other's place.
export function withFormat(ids: string[], id: string): string[] {
  const swap = id === "general_set" ? "general" : id === "general" ? "general_set" : null;
  return swap && ids.includes(swap) ? ids.map((x) => (x === swap ? id : x)) : [...ids, id];
}

// The groups each kind of project offers (direct instruction): a Content
// Planner its social and performance formats, a Project the rest and social
// too (direct instruction, 30 Dec 2026: a launch or an event has posts of
// its own; Web and Email keep to theirs by type), and both Other Creative,
// the catch-all. A post already in a format outside
// its project's list keeps it (see formatsOffLimits).
const DELIVERY_CATEGORIES: Record<"scheduled" | "continuous", readonly string[]> = {
  scheduled: ["Social — organic", "Performance marketing", "General"],
  continuous: ["Amazon", "Email and messaging", "Web and print", "Social — organic", "General"],
};

export function categoriesFor(delivery: "scheduled" | "continuous" | null | undefined): readonly string[] {
  return DELIVERY_CATEGORIES[delivery === "continuous" ? "continuous" : "scheduled"];
}

export function formatsFor(delivery: "scheduled" | "continuous" | null | undefined): FormatDefinition[] {
  const cats = categoriesFor(delivery);
  return OFFERED_FORMATS.filter((f) => cats.includes(f.category));
}

// Of a post's formats, those its project no longer offers: shown so they
// can be unticked, never offered to be picked again.
export function formatsOffLimits(ids: string[], delivery: "scheduled" | "continuous" | null | undefined): string[] {
  const offered = new Set(formatsFor(delivery).map((f) => f.id));
  return ids.filter((id) => !offered.has(id));
}

// A post can have several formats (creatives.formats, phase29). The first
// is the main one — it sets the Feed Preview's shape and is what
// creatives.format mirrors. An older row with no formats falls back to its
// single format.
// A post's formats, main first; none yet for an idea or concept made
// without one (phase114).
export function postFormats(c: { format: string | null; formats?: string[] | null }): string[] {
  return c.formats && c.formats.length ? c.formats : c.format ? [c.format] : [];
}

export function formatsLabel(ids: string[]): string {
  return ids.map((id) => formatById(id)?.label ?? id).join(" + ");
}

// Every chosen format's copy fields, once each, in first-seen order; a
// Meta ad's captions and headlines as many as its counts (phase224), 3 and
// 5 unless given.
export function copyFieldsFor(ids: string[], counts: VariantCounts = DEFAULT_VARIANT_COUNTS): string[] {
  const out: string[] = [];
  const beyond = (key: string) => {
    const c = CAPTION_VARIANTS.indexOf(key);
    if (c >= 0) return c >= counts.captions;
    const h = HEADLINE_VARIANTS.indexOf(key);
    return h >= 0 && h >= counts.headlines;
  };
  for (const id of ids) {
    for (const key of formatById(id)?.copyFields ?? []) if (!out.includes(key) && !beyond(key)) out.push(key);
  }
  return out;
}

// Carousels (phase31). Decided directly: 2–20 slides, with Meta Carousel Ad
// held to Meta's own limit of 10, as Facebook's own carousels are. LinkedIn's document carousel works the
// same way, with slide images rather than a PDF.
const CAROUSEL_MAX_SLIDES: Record<string, number> = {
  ig_carousel: 20,
  fb_carousel: 10,
  fb_video_carousel: 10,
  li_doc: 20,
  meta_carousel: 10,
  amz_gallery: 9,
  general_set: 20,
};
export const CAROUSEL_MIN_SLIDES = 2;

// The most slides the chosen formats allow, or null when none is a
// carousel. With several carousel formats, the tightest limit wins.
export function carouselMaxSlides(ids: string[]): number | null {
  const limits = ids.map((id) => CAROUSEL_MAX_SLIDES[id]).filter((n): n is number => !!n);
  return limits.length ? Math.min(...limits) : null;
}

// Stories (direct instruction): Instagram Story, Facebook Story and
// WhatsApp Status take a set of 1 to 20, each its own upload and Text on
// Image, as a carousel's slides are.
const STORY_MAX_FRAMES: Record<string, number> = { ig_story: 20, fb_story: 20, wa_status: 20 };
export const STORY_MIN_FRAMES = 1;
// A series (23 Dec 2026) is several by name: 2 to 20. A Static Story or
// Video Story is a single piece, with no count.
const SERIES_MAX_FRAMES: Record<string, number> = { ig_series_static: 20, ig_series_mixed: 20, fb_series_static: 20, fb_series_mixed: 20 };
export const SERIES_MIN_FRAMES = 2;

// How many pieces a post in these formats is made of, and what each is
// called: a carousel's slides (2 up), a series' stories (2 up) or a
// WhatsApp Status's (1 up); null
// for a single piece. A carousel among them wins; the tightest limit wins.
export function frameLimits(ids: string[]): { min: number; max: number; noun: "Slide" | "Story" } | null {
  const carousel = carouselMaxSlides(ids);
  if (carousel) return { min: CAROUSEL_MIN_SLIDES, max: carousel, noun: "Slide" };
  const series = ids.some((id) => SERIES_MAX_FRAMES[id]);
  const limits = ids.map((id) => STORY_MAX_FRAMES[id] ?? SERIES_MAX_FRAMES[id]).filter((n): n is number => !!n);
  return limits.length ? { min: series ? SERIES_MIN_FRAMES : STORY_MIN_FRAMES, max: Math.min(...limits), noun: "Story" } : null;
}

// Whether words kept per slide are named by their slide (Slide 1, Slide 2):
// only when there's more than one (direct instruction, 30 Dec 2026). A
// carousel with one slide written still says which.
export function numberSlides(texts: string[], slideCount: number | null | undefined): boolean {
  return (slideCount ?? 0) > 1 || texts.some((t, i) => i > 0 && !!t?.trim());
}

// The count as saved: a post of one piece (a single story) keeps none, as
// every other single-piece post does — the database takes 2 to 20, the
// carousel's range — and is read back as one (frameLimits' min).
export function storedSlideCount(n: number | null | undefined): number | null {
  return n && n > 1 ? n : null;
}

// What a post's artwork is called on its buttons (direct instruction):
// Upload Video, Add Creative, Update Creatives. Creatives for a carousel,
// or several stories; a Video for a video format (a single story too); a
// Creative otherwise.
export function artworkNoun(ids: string[], slideCount?: number | null): "Video" | "Creative" | "Creatives" {
  if ((frameLimits(ids)?.min ?? 1) > 1 || (slideCount ?? 0) > 1) return "Creatives";
  if (hasVideoFormat(ids)) return "Video";
  return "Creative";
}

// And its words: the Caption where any of its formats has one, its Copy
// otherwise (a LinkedIn ad's, an email's).
export function copyNoun(ids: string[]): "Caption" | "Copy" {
  return ids.some((id) => formatById(id)?.copyFields.includes("caption")) ? "Caption" : "Copy";
}

// A size, in pixels (phase139).
export interface FormatSize {
  w: number;
  h: number;
}
// A post's chosen sizes, by format (creatives.sizes); a format left out
// uses its default.
export type FormatSizes = Record<string, FormatSize>;

// Each format's sizes to choose from, its default first (decided directly:
// a default per format, changed in the post window under Format). The
// defaults are the prototype's own (its FORMATS' `d`); the rest are the
// platforms' other common sizes. Print is at 300dpi. A format with none
// (Email Campaign, Landing Page, Packaging, Other Creative) is drawn at its
// artwork's own shape unless a custom size is chosen; the text-only ones
// have no size at all.
const PIN_SIZES: [number, number][] = [[1000, 1500], [1000, 1000], [1000, 2100]];
const SIZE_PRESETS: Record<string, [number, number][]> = {
  // Instagram Post and Carousel: 3:4 first (direct instruction, 24 Nov
  // 2026, from the user's guide: it takes more of the feed); existing posts
  // keep 4:5 (phase165).
  ig_feed: [[1080, 1440], [1080, 1350], [1080, 1080], [1080, 566]],
  ig_carousel: [[1080, 1440], [1080, 1350], [1080, 1080], [1080, 566]],
  ig_reel: [[1080, 1920]],
  ig_story: [[1080, 1920]],
  ig_story_static: [[1080, 1920]],
  ig_story_video: [[1080, 1920]],
  ig_series_static: [[1080, 1920]],
  ig_series_mixed: [[1080, 1920]],
  fb_feed: [[1200, 630], [1080, 1080], [1080, 1350]],
  fb_carousel: [[1080, 1080], [1080, 1350]],
  fb_video_carousel: [[1080, 1080], [1080, 1350]],
  fb_reel: [[1080, 1920]],
  fb_story: [[1080, 1920]],
  fb_story_static: [[1080, 1920]],
  fb_story_video: [[1080, 1920]],
  fb_series_static: [[1080, 1920]],
  fb_series_mixed: [[1080, 1920]],
  li_image: [[1200, 627], [1200, 1200], [1080, 1350]],
  li_doc: [[1080, 1080], [1080, 1350]],
  li_video: [[1920, 1080], [1080, 1080], [1080, 1920]],
  yt_video: [[1920, 1080], [3840, 2160]],
  yt_short: [[1080, 1920]],
  yt_thumb: [[1280, 720]],
  wa_status: [[1080, 1920]],
  pin: PIN_SIZES,
  pin_abstract_static: PIN_SIZES,
  pin_model_static: PIN_SIZES,
  pin_product_static: PIN_SIZES,
  pin_model_video: PIN_SIZES,
  pin_product_video: PIN_SIZES,
  pin_mix_video: PIN_SIZES,
  pin_mix_static: PIN_SIZES,
  // Meta ads: 4:5 first (the same guide: 3:4 can't be promoted).
  meta_feed: [[1080, 1350], [1080, 1080], [1200, 628]],
  meta_story: [[1080, 1920]],
  meta_carousel: [[1080, 1350], [1080, 1080]],
  g_static_square: [[1200, 1200]],
  g_static_landscape: [[1200, 628]],
  g_static_portrait: [[960, 1200]],
  g_video_landscape: [[1920, 1080]],
  g_video_square: [[1080, 1080]],
  g_video_vertical: [[1080, 1920]],
  g_medium_rectangle: [[300, 250]],
  g_large_rectangle: [[336, 280]],
  g_leaderboard: [[728, 90]],
  g_large_leaderboard: [[970, 90]],
  g_wide_skyscraper: [[160, 600]],
  g_half_page: [[300, 600]],
  g_mobile_banner: [[320, 50]],
  li_sponsored: [[1200, 627], [1200, 1200]],
  apl_module: [[970, 600], [970, 300], [300, 300]],
  apl_premium: [[1464, 600], [1464, 625]],
  amz_main: [[2000, 2000]],
  amz_info: [[2000, 2000]],
  amz_gallery: [[2000, 2000]],
  amz_sb: [[1200, 628]],
  amz_store: [[1500, 750], [3000, 600]],
  em_banner: [[600, 200], [600, 300]],
  wa_broadcast: [[1080, 1080], [1200, 628]],
  web_hero: [[1920, 800], [1920, 1080], [1440, 600]],
  blog: [[1600, 900], [1200, 630]],
  deck: [[1920, 1080], [1024, 768]],
  ooh: [[4800, 1400], [4800, 2400]],
  print: [[2480, 3508], [3508, 4961], [1748, 2480]],
};

// Names for sizes that have one, so a choice reads as more than numbers.
const SIZE_NAMES: Record<string, string> = {
  "2480x3508": "A4",
  "3508x4961": "A3",
  "1748x2480": "A5",
  "4800x1400": "48 × 14 ft",
  "4800x2400": "48 × 24 ft",
};

// Formats with no artwork at all: no size to choose, and nothing to upload
// or put on an image.
export const TEXT_ONLY_FORMAT_IDS = new Set(["g_rsa", "sms", "push", "li_text"]);

// A post every one of whose formats is words only: no Creative, no Text on
// Image. One format with artwork among them, and it has artwork.
export function wordsOnly(ids: string[]): boolean {
  return ids.length > 0 && ids.every((id) => TEXT_ONLY_FORMAT_IDS.has(id));
}

export function hasSize(id: string): boolean {
  return !!formatById(id) && !TEXT_ONLY_FORMAT_IDS.has(id);
}

export function sizePresets(id: string): FormatSize[] {
  return (SIZE_PRESETS[id] ?? []).map(([w, h]) => ({ w, h }));
}

export function defaultSize(id: string): FormatSize | null {
  return sizePresets(id)[0] ?? null;
}

// The size a post is drawn at in this format: its chosen one, else the
// format's default, else none (the artwork's own shape).
export function postSize(id: string | null | undefined, sizes?: FormatSizes | null): FormatSize | null {
  if (!id) return null;
  return sizes?.[id] ?? defaultSize(id);
}

// "1080 × 1350 · 4:5", "1200 × 627 · 1.91:1", "2480 × 3508 · A4".
export function sizeLabel(size: FormatSize): string {
  const name = SIZE_NAMES[`${size.w}x${size.h}`];
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(size.w, size.h);
  const near = (n: number) => String(Math.round(n * 100) / 100);
  const ratio =
    size.w / g <= 32 && size.h / g <= 32
      ? `${size.w / g}:${size.h / g}`
      : size.w >= size.h
        ? `${near(size.w / size.h)}:1`
        : `1:${near(size.h / size.w)}`;
  return `${size.w} × ${size.h} · ${name ?? ratio}`;
}

// A format's shape as a CSS aspect-ratio ("1080 × 1350" → "1080 / 1350"):
// the post's chosen size, else the format's default; square for a format
// with no size, and for a post without a format yet (phase114).
export function aspectRatioCss(id: string | null | undefined, sizes?: FormatSizes | null): string {
  const size = postSize(id, sizes);
  return size ? `${size.w} / ${size.h}` : "1 / 1";
}

// The same shape as a number, width over height.
export function formatRatio(id: string | null | undefined, sizes?: FormatSizes | null): number {
  const [w, h] = aspectRatioCss(id, sizes).split(" / ").map(Number);
  return w / h;
}

// A copy version for the calendar tables' Caption/Copy column (direct
// instruction: every copy field, not just the caption). Only the fields the
// post's formats use, in their order, each set apart by a blank line and
// never labelled (direct instruction: no "Primary Text:" before a
// LinkedIn post's copy). Alt Text isn't shown.
export function copySummaryParts(
  fields: Record<string, string>,
  formatIds: string[],
  // A Meta ad's own; every one written unless given.
  counts: VariantCounts = ALL_VARIANTS,
): { caption: string | null; others: { label: string; text: string }[] } {
  // Not Alt Text (direct instruction: it's for the platform, not the
  // planner).
  const filled = copyFieldsFor(formatIds, counts).filter((key) => key !== "alt" && fields[key]?.trim());
  return {
    caption: filled.includes("caption") ? fields.caption.trim() : null,
    others: filled.filter((key) => key !== "caption").map((key) => ({ label: COPY_FIELD_LABELS[key] ?? key, text: fields[key].trim() })),
  };
}

// The same as one text, as the cell shows it and its Copy button copies.
export function copySummary(fields: Record<string, string>, formatIds: string[], counts?: VariantCounts): string {
  const { caption, others } = copySummaryParts(fields, formatIds, counts);
  return [caption, ...others.map((o) => o.text)].filter(Boolean).join("\n\n");
}

// What a post in these formats is expected to have, for the project
// table (direct instruction): a missing one reads Pending, in red; one the
// formats don't take reads as a dash. Matches the New Post window: slides
// for carousels and stories, VO for video, Copy and Alt Text where a
// format has those fields.
// A words-only post (wordsOnly) expects no Creative and no Text on Image.
export function expectedContent(ids: string[]): { slides: boolean; voiceover: boolean; copy: boolean; alt: boolean; artwork: boolean; imageText: boolean } {
  const fields = copyFieldsFor(ids);
  const art = !wordsOnly(ids);
  return { slides: !!frameLimits(ids), voiceover: hasVideoFormat(ids), copy: fields.length > 0, alt: fields.includes("alt"), artwork: art, imageText: art };
}
