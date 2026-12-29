import { EITHER_STORY_IDS, carouselMaxSlides, formatById, frameLimits, TEXT_ONLY_FORMAT_IDS } from "./formats.ts";

// Whether a format is made from images or video. The prototype's catalog
// doesn't say, so this is a reading of its formats: "either" (stories,
// Performance Max, Other Creative) never conflicts, and "text" is the
// formats with no artwork at all. docs/parity-gaps.md.
const VIDEO = new Set(["ig_reel", "fb_reel", "fb_video_carousel", "li_video", "yt_video", "yt_short", "g_video_landscape", "g_video_square", "g_video_vertical", "ig_story_video", "fb_story_video", "pin_model_video", "pin_product_video", "pin_mix_video"]);
const EITHER = new Set([...EITHER_STORY_IDS, "general", "general_set"]);
const TEXT = TEXT_ONLY_FORMAT_IDS;

export type MediaKind = "image" | "video" | "either" | "text";

export function mediaKind(id: string): MediaKind {
  if (VIDEO.has(id)) return "video";
  if (EITHER.has(id)) return "either";
  if (TEXT.has(id)) return "text";
  return "image";
}

const KIND_WORD: Record<MediaKind, string> = { image: "an image", video: "a video", either: "", text: "text only" };

function fixedRatio(id: string): string | null {
  const r = formatById(id)?.aspectRatio ?? "";
  return /^\d+(\.\d+)?:\d+(\.\d+)?$/.test(r) ? r : null;
}

function label(id: string) {
  return formatById(id)?.label ?? id;
}

// What a post that isn't a carousel is made of: a series is several.
function pieces(ids: string[]): string {
  return (frameLimits(ids)?.min ?? 1) > 1 ? "a set of stories" : "a single piece";
}

// Other Creative and its Set are the same thing, one or several: going to
// the Set keeps the image as its first (direct instruction, 29 Dec 2026),
// and back only matters with more than one uploaded.
const LOOSE = new Set(["general", "general_set"]);

// Why a post's uploaded artwork no longer fits after a format change —
// empty when it still fits. Decided directly, each of these warns before
// the artwork is removed: carousel to single or back, image to video or
// back, a different shape (both fixed ratios), and fewer slides than were
// uploaded. Compares the main (first) format; carousel-ness counts any.
// Stories warn when fewer are left than are uploaded.
export function artworkChangeReasons(
  before: { formats: string[]; slideCount: number | null },
  after: { formats: string[]; slideCount: number | null },
  uploadedSlides: number,
): string[] {
  const reasons: string[] = [];
  const a = before.formats[0];
  const b = after.formats[0];
  const wasCarousel = carouselMaxSlides(before.formats) !== null;
  const isCarousel = carouselMaxSlides(after.formats) !== null;
  const loose = LOOSE.has(a) && LOOSE.has(b);

  if (wasCarousel !== isCarousel && !loose) {
    reasons.push(
      wasCarousel
        ? `${label(a)} is a carousel and ${label(b)} is ${pieces(after.formats)}.`
        : `${label(a)} is ${pieces(before.formats)} and ${label(b)} is a carousel.`,
    );
  } else if (isCarousel && after.slideCount !== null && uploadedSlides > after.slideCount) {
    reasons.push(`The ${b === "general_set" ? "set" : "carousel"} goes down to ${after.slideCount} slides, and ${uploadedSlides} are uploaded.`);
  } else if (!isCarousel) {
    // Stories (direct instruction): fewer than are uploaded, or a single
    // piece after several.
    const stories = frameLimits(after.formats);
    const room = stories ? (after.slideCount ?? stories.min) : 1;
    if (uploadedSlides > room) {
      reasons.push(
        stories
          ? `The stories go down to ${room}, and ${uploadedSlides} are uploaded.`
          : `${label(b)} is a single piece, and ${uploadedSlides} are uploaded.`,
      );
    }
  }

  const ka = mediaKind(a);
  const kb = mediaKind(b);
  if (ka !== kb && ka !== "either" && kb !== "either") {
    reasons.push(`${label(a)} is ${KIND_WORD[ka]} and ${label(b)} is ${KIND_WORD[kb]}.`);
  }

  const ra = fixedRatio(a);
  const rb = fixedRatio(b);
  if (ra && rb && ra !== rb) reasons.push(`${label(a)} is ${ra} and ${label(b)} is ${rb}.`);

  return reasons;
}
