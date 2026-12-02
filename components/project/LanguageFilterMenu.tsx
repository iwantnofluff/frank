"use client";

import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { ALL_LANGUAGE_KEYS, LANGUAGES, languageFilterLabel, type LanguageKey } from "@/lib/languages";

// The table's Languages filter (phase187, direct instruction: working as
// Statuses does): All Languages, each language, and No Language for posts
// with none picked yet, any combination at once.
export function LanguageFilterMenu({ value, onChange }: { value: LanguageKey[]; onChange: (next: LanguageKey[]) => void }) {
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
        <div className={`colpop on fmtpop motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="dialog" aria-label="Languages" style={{ width: 220 }}>
          <div className="cp-b langpop-b">
            <button type="button" className="cpr" role="checkbox" aria-checked={all} onClick={() => onChange(all ? [] : ALL_LANGUAGE_KEYS)}>
              {tick(all)}
              <span className="cn">
                <b>All Languages</b>
              </span>
            </button>
            {LANGUAGES.map((l) => row(l, l))}
            {row("none", "No Language")}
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
