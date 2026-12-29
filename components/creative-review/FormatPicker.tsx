"use client";

import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { categoriesFor, defaultSize, formatById, formatsByCategory, formatsLabel, formatsOffLimits, TEXT_ONLY_FORMAT_IDS, type FormatDefinition, withFormat } from "@/lib/formats";

// The New/Edit Post window's Format field: tick any number of formats, from
// any content type. Replaces the prototype's Content Type + Format selects
// (one format each) — docs/parity-gaps.md. The same .colpop shell and
// .cpr/.cbx rows as the table's Display Columns picker.
//
// Order is the order ticked, and the first one is the main format (Feed
// Preview shape). A new post starts with none ticked (direct instruction);
// once a post exists, at least one always stays ticked. Done at the foot
// closes it (direct instruction: clicking outside wasn't obvious).
//
// Only the formats the project's kind offers (lib/formats.ts); one already
// ticked that the project no longer offers shows under its own heading,
// first, so it can be unticked.
export function FormatPicker({
  id,
  value,
  delivery,
  onlyCategories = null,
  onChange,
  allowEmpty = false,
}: {
  id?: string;
  value: string[];
  delivery: "scheduled" | "continuous";
  // Its project type's (Paid Campaign's ad formats, decided directly 11
  // Dec 2026); null for every category the project has.
  onlyCategories?: string[] | null;
  onChange: (next: string[]) => void;
  // A new post's: the last one can be unticked too.
  allowEmpty?: boolean;
}) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  // Opens and closes with motion (hooks/use-presence.ts).
  const pop = usePresence(anchor);
  const [query, setQuery] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useViewportFit(ref, pop.shown, { side: "below", gap: 4, align: "start" });

  useEffect(() => {
    if (!anchor) return;
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (ref.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setAnchor(null);
    }
    function onKey(e: KeyboardEvent) {
      // Closes the picker, not the whole post window behind it.
      if (e.key === "Escape") {
        e.stopPropagation();
        setAnchor(null);
      }
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [anchor]);

  function toggle(fid: string) {
    if (value.includes(fid)) {
      if (value.length > 1 || allowEmpty) onChange(value.filter((x) => x !== fid));
    } else {
      onChange(withFormat(value, fid));
    }
  }

  const q = query.trim().toLowerCase();
  const shownCategories = categoriesFor(delivery).filter((cat) => !onlyCategories || onlyCategories.includes(cat));

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="fmtpick"
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setQuery("");
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        {value.length ? formatsLabel(value) : <span className="fmtpick-none">Choose formats</span>}
      </button>
      {pop.shown && (
        <div className={`colpop on fmtpop motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="dialog" aria-label="Formats" style={{ width: Math.max(pop.shown.width, 330) }}>
          <div className="cp-h">
            <b>Formats</b>
            <span className="cs">{value.length} chosen</span>
          </div>
          <div className="cp-s">
            <svg viewBox="0 0 24 24">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input placeholder="Find a format" value={query} onChange={(e) => setQuery(e.target.value)} autoFocus />
          </div>
          <div className="cp-b">
            {/* One no longer offered first, where its tick can be seen. */}
            {[
              {
                cat: "No longer offered here",
                list: [
                  ...formatsOffLimits(value, delivery),
                  ...value.filter((fid) => onlyCategories && !formatsOffLimits([fid], delivery).length && !onlyCategories.includes(formatById(fid)?.category ?? "")),
                ].flatMap((fid) => formatById(fid) ?? []),
              },
              ...shownCategories.flatMap((cat) => byPlatform(cat, shownCategories.length > 1)),
            ].map(({ cat, list, sub, head }) => {
              const rows = list.filter((f) => !q || f.label.toLowerCase().includes(q));
              if (!rows.length) return null;
              return (
                <div key={`${head ?? ""}${cat}`} role="group" aria-label={cat}>
                  {head && <div className="fmtpop-cat">{head}</div>}
                  <div className={sub ? "fmtpop-cat fmtpop-sub" : "fmtpop-cat"}>{cat}</div>
                  {rows.map((f) => {
                    const on = value.includes(f.id);
                    return (
                      <button
                        type="button"
                        key={f.id}
                        className="cpr"
                        role="checkbox"
                        aria-checked={on}
                        aria-label={f.label}
                        aria-description={value[0] === f.id && value.length > 1 ? "Main format" : undefined}
                        onClick={() => toggle(f.id)}
                      >
                        <span className={`cbx${on ? " on" : ""}`}>
                          <svg viewBox="0 0 24 24">
                            <path d="M20 6L9 17l-5-5" />
                          </svg>
                        </span>
                        <span className="cn" title={f.campaigns ? `${f.label}: ${f.campaigns}` : undefined}>
                          {f.short ?? f.label}
                        </span>
                        {value[0] === f.id && value.length > 1 ? (
                          <span className="cs">Main</span>
                        ) : (
                          f.platform === "Google" && sizeNote(f) && <span className="cs">{sizeNote(f)}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
          <div className="fmtpop-f">
            <button type="button" className="btn primary sm" onClick={() => setAnchor(null)}>
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}

// A content type's formats, under its own heading; an ad type's under its
// platforms' (decided directly, 12 Dec 2026: Meta, Google, LinkedIn), the
// type's own heading above the first only when other types show too.
function byPlatform(cat: string, withHead: boolean): { cat: string; list: FormatDefinition[]; sub?: boolean; head?: string }[] {
  const list = formatsByCategory(cat);
  const platforms = [...new Set(list.map((f) => f.platform).filter((p): p is string => !!p))];
  if (!platforms.length) return [{ cat, list }];
  return platforms.map((p, i) => ({ cat: p, list: list.filter((f) => f.platform === p), sub: withHead, head: withHead && i === 0 ? cat : undefined }));
}

// A Google format's size, beside it: "1200 × 1200"; a search ad's words
// only.
function sizeNote(f: FormatDefinition): string | null {
  if (TEXT_ONLY_FORMAT_IDS.has(f.id)) return "Words only";
  const size = defaultSize(f.id);
  return size ? `${size.w} × ${size.h}` : null;
}
