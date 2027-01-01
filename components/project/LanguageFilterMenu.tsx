"use client";

import { scaled } from "@/lib/display-size";
import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { useClientDetail, useStarLanguage } from "@/hooks/use-client";
import { useIsStaff } from "@/hooks/use-is-staff";
import { errorMessage } from "@/lib/errors";
import { ALL_LANGUAGE_KEYS, languageFilterLabel, languageGroups, type Language, type LanguageKey } from "@/lib/languages";

// The table's Languages filter (phase187, direct instruction: working as
// Statuses does): All Languages, each language, and No Language for posts
// with none picked yet, any combination at once. The client's starred
// languages first, the team starring and unstarring them here (phase191,
// direct instruction, 3 Dec 2026), the rest A to Z.
export function LanguageFilterMenu({
  value,
  onChange,
  clientId,
}: {
  value: LanguageKey[];
  onChange: (next: LanguageKey[]) => void;
  clientId: string | null | undefined;
}) {
  const { data: client } = useClientDetail(clientId ?? "");
  const { starred, rest } = languageGroups(client?.starred_languages);
  const { isStaff, isPending: staffPending } = useIsStaff();
  const canStar = !!client && isStaff && !staffPending;
  const star = useStarLanguage(clientId ?? "");
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const pop = usePresence(anchor);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useViewportFit(ref, pop.shown, { side: "below", gap: 4, align: "end" });

  useEffect(() => {
    if (!anchor) return;
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (ref.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setAnchor(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAnchor(null);
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchor]);

  const all = value.length === ALL_LANGUAGE_KEYS.length;
  // Kept in the list's own order, whatever order they're ticked in.
  const toggle = (k: LanguageKey) => onChange(ALL_LANGUAGE_KEYS.filter((s) => (s === k ? !value.includes(k) : value.includes(s))));
  const tick = (on: boolean) => (
    <span className={`cbx${on ? " on" : ""}`}>
      <svg viewBox="0 0 24 24">
        <path d="M20 6L9 17l-5-5" />
      </svg>
    </span>
  );
  const row = (k: LanguageKey, label: string) => (
    <button type="button" key={k} className="cpr" role="checkbox" aria-checked={value.includes(k)} aria-label={label} onClick={() => toggle(k)}>
      {tick(value.includes(k))}
      <span className="cn">{label}</span>
    </button>
  );
  // A language with its star beside it, for the team.
  const languageRow = (l: Language, on: boolean) =>
    canStar ? (
      <div className="langrow" key={l}>
        {row(l, l)}
        <button
          type="button"
          className={`langstar${on ? " on" : ""}`}
          aria-pressed={on}
          aria-label={on ? `Unstar ${l}` : `Star ${l}`}
          title={on ? "Unstar" : "Star, to show it first"}
          onClick={() => star.mutate({ language: l, on: !on })}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
          </svg>
        </button>
      </div>
    ) : (
      row(l, l)
    );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="sort sortbtn"
        aria-label="Language"
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        {languageFilterLabel(value)}
      </button>
      {pop.shown && (
        <div className={`colpop on fmtpop motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="dialog" aria-label="Languages" style={{ width: scaled(220) }}>
          <div className="cp-b langpop-b">
            <button type="button" className="cpr" role="checkbox" aria-checked={all} onClick={() => onChange(all ? [] : ALL_LANGUAGE_KEYS)}>
              {tick(all)}
              <span className="cn">
                <b>All Languages</b>
              </span>
            </button>
            {starred.map((l) => languageRow(l, true))}
            {starred.length > 0 && <div className="langsep" role="separator" />}
            {rest.map((l) => languageRow(l, false))}
            {row("none", "No Language")}
            {star.error && <p className="autherr">{errorMessage(star.error, "Couldn't change the star")}</p>}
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
