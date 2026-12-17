"use client";

import { CAPTION_VARIANTS, DEFAULT_VARIANT_COUNTS, HEADLINE_VARIANTS, VARIANT_LETTERS, hasCopyVariants, type VariantCounts } from "@/lib/formats";

// A Meta ad's caption and headline variants in the phone (decided directly,
// 11 Dec 2026): A to start, another picked in Versions, on the post's page
// and on a review link (direct instruction, 17 Dec 2026).
// Only the variants written are offered, up to as many as the ad's Brief
// asks for (phase224), and only once there's more than A to pick from.

const LETTERS = VARIANT_LETTERS;

// The variant keys an ad has: as many as its counts.
function keysFor(counts: VariantCounts) {
  return { captions: CAPTION_VARIANTS.slice(0, counts.captions), headlines: HEADLINE_VARIANTS.slice(0, counts.headlines) };
}

// Which caption and headline are showing: the ones picked, or A where a
// pick is empty or past the ad's counts (as variantFields draws them), so a
// comment on their words is on the right one (direct instruction, 17 Dec
// 2026).
export function shownVariantKeys(
  fields: Record<string, string> | null | undefined,
  caption: string,
  headline: string,
  counts: VariantCounts = DEFAULT_VARIANT_COUNTS,
): { caption: string; headline: string } {
  const keys = keysFor(counts);
  const has = (k: string) => (keys.captions.includes(k) || keys.headlines.includes(k)) && !!fields?.[k]?.trim();
  return { caption: has(caption) ? caption : "primary", headline: has(headline) ? headline : "headline" };
}

// The fields to draw, the variants picked standing in for the Primary
// Text and Headline (A). One picked since emptied falls back to A.
export function variantFields(
  fields: Record<string, string> | null | undefined,
  caption: string,
  headline: string,
  counts: VariantCounts = DEFAULT_VARIANT_COUNTS,
): Record<string, string> | null | undefined {
  if (!fields) return fields;
  const keys = keysFor(counts);
  // One picked past the ad's counts (lowered since) is A.
  const has = (k: string) => (keys.captions.includes(k) || keys.headlines.includes(k)) && !!fields[k]?.trim();
  return {
    ...fields,
    primary: has(caption) ? fields[caption] : (fields.primary ?? ""),
    headline: has(headline) ? fields[headline] : (fields.headline ?? ""),
  };
}

// Whether there's a choice to offer for this post.
export function hasVariantChoice(
  fields: Record<string, string> | null | undefined,
  formats: string[],
  counts: VariantCounts = DEFAULT_VARIANT_COUNTS,
): boolean {
  if (!fields || !hasCopyVariants(formats)) return false;
  const { captions, headlines } = keysFor(counts);
  return [...captions.slice(1), ...headlines.slice(1)].some((k) => !!fields[k]?.trim());
}

// The same choice as rows of the post page's Versions menu (direct
// instruction, 11 Dec 2026), after its Copy: Caption and Headline, each a
// dropdown of A and the variants written.
// A video filling the phone goes back to its own size when another
// caption or headline is picked, so the words picked show (direct
// instruction, 17 Dec 2026). Heard by VideoPlayer.
export const COLLAPSE_VIDEO_EVENT = "frank-collapse-video";
// And Versions' Reset puts a video that opens filling the phone (a Reel, a
// Story) back to filling it (direct instruction, 17 Dec 2026).
export const RESTORE_VIDEO_EVENT = "frank-restore-video";
export function restoreVideos() {
  window.dispatchEvent(new Event(RESTORE_VIDEO_EVENT));
}
// Then the words picked brought into view in the phone (direct
// instruction, 17 Dec 2026): the caption, or the headline in the ad's bar
// under its artwork; once the video's left full size and the post's laid
// out again.
function showPicked(which: "caption" | "headline") {
  window.dispatchEvent(new Event(COLLAPSE_VIDEO_EVENT));
  const sel = which === "caption" ? ".ig-cap" : ".pp-ctabar";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      // The one showing: a review link keeps its computer and phone layouts
      // both on the page, one hidden.
      const shown = [...document.querySelectorAll<HTMLElement>(`.phoneframe ${sel}, .m-card ${sel}`)].find((el) => el.getClientRects().length > 0);
      shown?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }),
  );
}

export function VariantSelects({
  fields,
  formats,
  counts = DEFAULT_VARIANT_COUNTS,
  caption,
  headline,
  onCaption,
  onHeadline,
  separator = true,
}: {
  fields: Record<string, string> | null | undefined;
  formats: string[];
  counts?: VariantCounts;
  caption: string;
  headline: string;
  onCaption: (key: string) => void;
  onHeadline: (key: string) => void;
  // The line above them, after the post page's own versions; none where
  // they're all the menu has (a review link).
  separator?: boolean;
}) {
  if (!hasVariantChoice(fields, formats, counts)) return null;
  const keys = keysFor(counts);
  const row = (id: string, name: string, keys: readonly string[], picked: string, onPick: (key: string) => void) => {
    const offered = keys.filter((k, i) => i === 0 || !!fields?.[k]?.trim());
    if (offered.length < 2) return null;
    const shown = offered.includes(picked) ? picked : keys[0];
    return (
      <div className="vsel">
        <label htmlFor={id}>{name}</label>
        <select
          id={id}
          value={shown}
          onChange={(e) => {
            onPick(e.target.value);
            showPicked(id === "vCaption" ? "caption" : "headline");
          }}
        >
          {offered.map((k) => (
            <option key={k} value={k}>
              {LETTERS[keys.indexOf(k)]}
            </option>
          ))}
        </select>
      </div>
    );
  };
  const caption_ = row("vCaption", "Caption", keys.captions, caption, onCaption);
  const headline_ = row("vHeadline", "Headline", keys.headlines, headline, onHeadline);
  if (!caption_ && !headline_) return null;
  return (
    <>
      {/* A thin line between the saved versions above and the variants
          (direct instruction, 11 Dec 2026). */}
      {separator && <div className="vmenu-sep" role="separator" />}
      {caption_}
      {headline_}
    </>
  );
}
