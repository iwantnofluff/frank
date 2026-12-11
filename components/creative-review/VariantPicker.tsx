"use client";

import { CAPTION_VARIANTS, HEADLINE_VARIANTS, hasCopyVariants } from "@/lib/formats";

// A Meta ad's caption and headline variants in the phone (decided directly,
// 11 Dec 2026): A to start, and pickers under the phone to show another.
// Only the variants written are offered, and only once there's more than
// A to pick from.

const LETTERS = ["A", "B", "C", "D", "E"];

// Its height, kept free under the phone (PhoneFrame's reserve).
export const VARIANT_PICKER_H = 76;

// The fields to draw, the variants picked standing in for the Primary
// Text and Headline (A). One picked since emptied falls back to A.
export function variantFields(
  fields: Record<string, string> | null | undefined,
  caption: string,
  headline: string,
): Record<string, string> | null | undefined {
  if (!fields) return fields;
  const has = (k: string) => !!fields[k]?.trim();
  return {
    ...fields,
    primary: has(caption) ? fields[caption] : (fields.primary ?? ""),
    headline: has(headline) ? fields[headline] : (fields.headline ?? ""),
  };
}

// Whether there's a choice to offer for this post.
export function hasVariantChoice(fields: Record<string, string> | null | undefined, formats: string[]): boolean {
  if (!fields || !hasCopyVariants(formats)) return false;
  return [...CAPTION_VARIANTS.slice(1), ...HEADLINE_VARIANTS.slice(1)].some((k) => !!fields[k]?.trim());
}

export function VariantPicker({
  fields,
  formats,
  caption,
  headline,
  onCaption,
  onHeadline,
}: {
  fields: Record<string, string> | null | undefined;
  formats: string[];
  caption: string;
  headline: string;
  onCaption: (key: string) => void;
  onHeadline: (key: string) => void;
}) {
  if (!hasVariantChoice(fields, formats)) return null;
  const row = (name: string, keys: readonly string[], picked: string, onPick: (key: string) => void) => {
    // A always, then each variant written.
    const offered = keys.filter((k, i) => i === 0 || !!fields?.[k]?.trim());
    if (offered.length < 2) return null;
    const shown = offered.includes(picked) ? picked : keys[0];
    return (
      <div className="vpick-row" role="group" aria-label={`${name} shown`}>
        <span className="vpick-l">{name}</span>
        {offered.map((k) => (
          <button key={k} type="button" className="chip" aria-pressed={k === shown} aria-label={`${name} ${LETTERS[keys.indexOf(k)]}`} onClick={() => onPick(k)}>
            {LETTERS[keys.indexOf(k)]}
          </button>
        ))}
      </div>
    );
  };
  return (
    <div className="vpick">
      {row("Caption", CAPTION_VARIANTS, caption, onCaption)}
      {row("Headline", HEADLINE_VARIANTS, headline, onHeadline)}
    </div>
  );
}

// The same choice as rows of the post page's Versions menu (direct
// instruction, 11 Dec 2026), after its Copy: Caption and Headline, each a
// dropdown of A and the variants written.
export function VariantSelects({
  fields,
  formats,
  caption,
  headline,
  onCaption,
  onHeadline,
}: {
  fields: Record<string, string> | null | undefined;
  formats: string[];
  caption: string;
  headline: string;
  onCaption: (key: string) => void;
  onHeadline: (key: string) => void;
}) {
  if (!hasVariantChoice(fields, formats)) return null;
  const row = (id: string, name: string, keys: readonly string[], picked: string, onPick: (key: string) => void) => {
    const offered = keys.filter((k, i) => i === 0 || !!fields?.[k]?.trim());
    if (offered.length < 2) return null;
    const shown = offered.includes(picked) ? picked : keys[0];
    return (
      <div className="vsel">
        <label htmlFor={id}>{name}</label>
        <select id={id} value={shown} onChange={(e) => onPick(e.target.value)}>
          {offered.map((k) => (
            <option key={k} value={k}>
              {LETTERS[keys.indexOf(k)]}
            </option>
          ))}
        </select>
      </div>
    );
  };
  const caption_ = row("vCaption", "Caption", CAPTION_VARIANTS, caption, onCaption);
  const headline_ = row("vHeadline", "Headline", HEADLINE_VARIANTS, headline, onHeadline);
  if (!caption_ && !headline_) return null;
  return (
    <>
      {/* A thin line between the saved versions above and the variants
          (direct instruction, 11 Dec 2026). */}
      <div className="vmenu-sep" role="separator" />
      {caption_}
      {headline_}
    </>
  );
}
