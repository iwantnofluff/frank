import { formatKind, formatsFor, postFormats } from "./formats.ts";
import { IDEA, isIdea, stageLabel } from "./stage-labels.ts";
import { languageKey, type LanguageKey } from "./languages.ts";
import { NO_COLLECTION } from "./collections.ts";

// The planner's filters (direct instruction): status by the stages a
// post moves through (the older bands, Changes Requested / Rejected, went;
// In Production is a stage again, phase102), plus Idea for a post with no
// date yet, any combination of them at once; and platform by the formats
// a post goes out as.
export type StatusKey = "idea" | "1" | "2" | "3" | "4" | "5" | "6" | "7";
export type PlatformKey = "instagram" | "facebook" | "linkedin" | "pinterest" | "youtube" | "whatsapp" | "google" | "other";
// Video or Static (direct instruction, 3 Dec 2026): a Story, which can be
// either, shows under both.
export type TypeFilter = "all" | "video" | "static";
// What a post goes out as (direct instruction, 28 Dec 2026), as its Format
// column names it.
export type ShapeKey = "post" | "carousel" | "reel" | "story" | "video" | "thumbnail" | "ad" | "other";
// Whether a post has artwork, or copy (direct instruction, 3 Dec 2026).
export type HasFilter = "all" | "yes" | "no";
// Which posts the table holds (direct instruction, 3 Dec 2026: All added
// to Active and Archived), the team's.
export type PostsShown = "active" | "archived" | "all";

export const STATUS_OPTIONS: { value: StatusKey; label: string }[] = [
  { value: "idea", label: `0. ${IDEA.label}` },
  ...([1, 2, 3, 4, 5, 6, 7] as const).map((n) => ({ value: String(n) as StatusKey, label: `${n}. ${stageLabel(n, "scheduled")}` })),
];
export const ALL_STATUSES: StatusKey[] = STATUS_OPTIONS.map((o) => o.value);

// What the filter's button says: All Statuses, the one chosen, or how many.
export function statusFilterLabel(statuses: StatusKey[]): string {
  if (statuses.length === ALL_STATUSES.length) return "All Statuses";
  if (statuses.length === 0) return "No Statuses";
  if (statuses.length === 1) return STATUS_OPTIONS.find((o) => o.value === statuses[0])!.label;
  return `${statuses.length} Statuses`;
}

// A shared Table link's starting statuses (direct instruction: picked in
// its Share window): ?statuses=1,4. Every status is the plain link.
export function statusesParam(statuses: StatusKey[]): string | null {
  return statuses.length === ALL_STATUSES.length ? null : statuses.join(",");
}

// What a link asked for, in the list's own order; null when it asked nothing.
export function parseStatusesParam(param: string | null): StatusKey[] | null {
  if (param === null) return null;
  const asked = new Set(param.split(","));
  return ALL_STATUSES.filter((s) => asked.has(s));
}

// A shared Table link's starting month (direct instruction: picked in its
// Share window): ?month=2027-03. None is whatever month it's opened in.
export function parseMonthParam(param: string | null): string | null {
  if (!param || !/^\d{4}-(0[1-9]|1[0-2])$/.test(param)) return null;
  // Local midnight on the 1st, as the tables' own dates are.
  return `${param}-01T00:00:00`;
}

// The months a project's posts fall in, as ?month= takes them, in order.
export function postMonths(dates: (string | null | undefined)[]): { month: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const d of dates) {
    if (!d) continue;
    const dt = new Date(d.length === 10 ? `${d}T00:00:00` : d);
    const month = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    counts.set(month, (counts.get(month) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([month, count]) => ({ month, count }));
}

// Which status a post counts as: Idea while it has no date, else its stage.
export function statusKey(post: { stage: number; scheduled_at?: string | null; due_on?: string | null }): StatusKey {
  return isIdea(post) ? "idea" : (String(post.stage) as StatusKey);
}

// Instagram, Facebook and WhatsApp apart (direct instruction, 28 Dec 2026:
// they were one, Meta).
export const PLATFORM_OPTIONS: { value: PlatformKey; label: string }[] = [
  { value: "instagram", label: "Instagram" },
  { value: "facebook", label: "Facebook" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "pinterest", label: "Pinterest" },
  { value: "youtube", label: "YouTube" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "google", label: "Google" },
  { value: "other", label: "Other" },
];

// Called Media on screen (direct instruction, 28 Dec 2026): Type is the
// project's.
export const TYPE_FILTERS: { value: TypeFilter; label: string }[] = [
  { value: "all", label: "All Media" },
  { value: "video", label: "Video" },
  { value: "static", label: "Static" },
];

export const SHAPE_OPTIONS: { value: ShapeKey; label: string }[] = [
  { value: "post", label: "Post" },
  { value: "carousel", label: "Carousel" },
  { value: "reel", label: "Reel" },
  { value: "story", label: "Story" },
  { value: "video", label: "YouTube Video" },
  { value: "thumbnail", label: "YouTube Thumbnail" },
  { value: "ad", label: "Ad" },
  { value: "other", label: "Other" },
];

export const HAS_FILTERS: { value: HasFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
];

export const POSTS_SHOWN: { value: PostsShown; label: string }[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "archived", label: "Archived" },
];

// Which platforms a format goes out on: a Meta ad, Instagram and Facebook.
// Anything else (email, print, Other Creative…) is Other.
export function platformsOf(formatId: string): PlatformKey[] {
  if (formatId.startsWith("ig_")) return ["instagram"];
  if (formatId.startsWith("fb_")) return ["facebook"];
  if (formatId.startsWith("meta_")) return ["instagram", "facebook"];
  if (formatId.startsWith("wa_")) return ["whatsapp"];
  if (formatId.startsWith("li_")) return ["linkedin"];
  if (formatId === "pin" || formatId.startsWith("pin_")) return ["pinterest"];
  if (formatId.startsWith("yt_")) return ["youtube"];
  if (formatId.startsWith("g_")) return ["google"];
  return ["other"];
}

// Which of them a format is, whatever its platform. A Series is a run of
// Stories; a Short is YouTube's Reel. Every format is one of them (direct
// instruction, 28 Dec 2026: the lists cover everything), email, web and
// Other Creative being Other.
export function shapeOf(formatId: string): ShapeKey {
  if (/^(ig|fb)_(story|series)/.test(formatId) || formatId === "wa_status") return "story";
  if (["ig_reel", "fb_reel", "yt_short"].includes(formatId)) return "reel";
  if (["ig_carousel", "fb_carousel", "fb_video_carousel", "li_doc"].includes(formatId)) return "carousel";
  if (["ig_feed", "fb_feed", "li_image", "li_video", "li_text"].includes(formatId) || platformsOf(formatId).includes("pinterest")) return "post";
  if (formatId === "yt_video") return "video";
  if (formatId === "yt_thumb") return "thumbnail";
  if (/^(meta|g)_/.test(formatId) || formatId === "li_sponsored") return "ad";
  return "other";
}

// Whether any of a Project's pieces is one of the named formats: its Format
// filter has nothing to tell apart when they're all Other (web, email…).
export function hasNamedShape(posts: { format: string | null; formats?: string[] | null }[]): boolean {
  return posts.some((p) => postFormats(p).some((f) => shapeOf(f) !== "other"));
}

// Greyed in one list by what's ticked in the other (direct instruction, 28
// Dec 2026): the formats no ticked platform has (YouTube unticked, its Video
// and Thumbnail), and the platforms left with none of their formats ticked
// (Story unticked, WhatsApp). From the formats a planner offers.
const PAIRS = formatsFor("scheduled").flatMap((f) => platformsOf(f.id).map((platform) => ({ platform, shape: shapeOf(f.id) })));
export function greyedShapes(platforms: PlatformKey[] | null): ShapeKey[] {
  if (!platforms) return [];
  return SHAPE_OPTIONS.map((o) => o.value).filter((s) => !PAIRS.some((p) => p.shape === s && platforms.includes(p.platform)));
}
export function greyedPlatforms(shapes: ShapeKey[] | null): PlatformKey[] {
  if (!shapes) return [];
  return PLATFORM_OPTIONS.map((o) => o.value).filter((v) => !PAIRS.some((p) => p.platform === v && shapes.includes(p.shape)));
}

// Ticking and unticking one, null being All: every one listed ticked is All
// again.
export function togglePicked<K extends string>(options: { value: K }[], picked: K[] | null, key: K): K[] | null {
  const now = picked ?? options.map((o) => o.value);
  const next = options.map((o) => o.value).filter((v) => (v === key ? !now.includes(v) : now.includes(v)));
  return next.length === options.length ? null : next;
}

// What its button says: All Platforms, the one picked, or how many, those
// greyed not counted.
export function pickedLabel<K extends string>(name: string, options: { value: K; label: string }[], value: K[] | null, greyed: K[] = []): string {
  if (value === null) return `All ${name}s`;
  const picked = value.filter((v) => !greyed.includes(v));
  if (picked.length === 0) return `No ${name}s`;
  if (picked.length === 1) return options.find((o) => o.value === picked[0])?.label ?? `1 ${name}`;
  return `${picked.length} ${name}s`;
}

export const samePicked = (a: string[] | null, b: string[] | null) => (a && b ? a.join() === b.join() : a === b);

// A saved view's, read back in the list's order. One saved before platforms
// were ticked has a single `platform`, Meta being three of them.
export function savedPlatforms(filters: { platforms?: string[]; platform?: string } | null | undefined): PlatformKey[] | null {
  const kept = filters?.platforms ?? (filters?.platform === "meta" ? ["instagram", "facebook", "whatsapp"] : filters?.platform ? [filters.platform] : null);
  return kept && PLATFORM_OPTIONS.map((o) => o.value).filter((v) => kept.includes(v));
}
export function savedShapes(filters: { formats?: string[] } | null | undefined): ShapeKey[] | null {
  const kept = filters?.formats;
  return kept ? SHAPE_OPTIONS.map((o) => o.value).filter((v) => kept.includes(v)) : null;
}

export interface PostFilter {
  statuses: StatusKey[];
  // On any of these platforms; every post when not given, or null.
  platforms?: PlatformKey[] | null;
  // Statuses whose posts are hidden (phase143), unless
  // Show Hidden is ticked.
  hidden?: ReadonlySet<string>;
  // The languages shown (phase187), "none" for a post with none picked;
  // every post when not given.
  languages?: LanguageKey[];
  // On any of these collections, by id, "none" being a post without (phase262);
  // every post when not given, or null.
  collections?: string[] | null;
  // Video or Static; every post when not given.
  type?: TypeFilter;
  // Any of Post, Carousel, Reel, Story and the rest; the same.
  formats?: ShapeKey[] | null;
  // With or without artwork, or copy; every post when not given, or while
  // which posts have them isn't known yet (withCreative, withCopy: the
  // ids of those that do).
  creative?: HasFilter;
  copy?: HasFilter;
  withCreative?: ReadonlySet<string>;
  withCopy?: ReadonlySet<string>;
}

export const NO_FILTER: PostFilter = { statuses: ALL_STATUSES };

// Whether a post shows: its status (Idea or stage), one of its formats
// that's on a platform, of the type and of a format asked for all at
// once (LinkedIn and Story isn't a LinkedIn post that's also an Instagram
// Story; a post with no format yet is Other, and neither Video nor
// Static), and whether it has artwork and copy.
export function matchesFilter(
  post: { id?: string; stage: number; format: string | null; formats?: string[] | null; scheduled_at?: string | null; due_on?: string | null; status_id?: string | null; language?: string | null; collection?: { id: string } | null },
  filter: PostFilter,
): boolean {
  if (post.status_id && filter.hidden?.has(post.status_id)) return false;
  if (filter.languages && !filter.languages.includes(languageKey(post))) return false;
  if (filter.collections && !filter.collections.includes(post.collection?.id ?? NO_COLLECTION)) return false;
  if (!filter.statuses.includes(statusKey(post))) return false;
  const { platforms, type = "all", formats } = filter;
  const fits = (f: string) =>
    (!platforms || platformsOf(f).some((p) => platforms.includes(p))) &&
    (type === "all" || (!!f && [type, "both"].includes(formatKind(f)))) &&
    (!formats || formats.includes(shapeOf(f)));
  const ids = postFormats(post);
  if ((platforms || type !== "all" || formats) && !(ids.length ? ids : [""]).some(fits)) return false;
  if (!hasMatches(filter.creative, filter.withCreative, post.id)) return false;
  if (!hasMatches(filter.copy, filter.withCopy, post.id)) return false;
  return true;
}

function hasMatches(want: HasFilter | undefined, withIt: ReadonlySet<string> | undefined, id: string | undefined): boolean {
  if (!want || want === "all" || !withIt || !id) return true;
  return withIt.has(id) === (want === "yes");
}
