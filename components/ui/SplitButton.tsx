"use client";

import { scaled } from "@/lib/display-size";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";

// The prototype's .split button (#briefWrap: New Brief + a caret, "How to
// add it"): the main part does the default action, the caret opens a small
// menu of alternatives — the same .colpop/.cpr shell RowActionsMenu uses.
export function SplitButton({
  label,
  onClick,
  menuLabel,
  items,
  ariaLabel,
}: {
  label: ReactNode;
  // Its full name where the label is short ("+ New" is "New Post").
  ariaLabel?: string;
  onClick: () => void;
  menuLabel: string;
  items: { label: string; hint?: string; onClick: () => void }[];
}) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  // Opens and closes with motion (hooks/use-presence.ts).
  const pop = usePresence(anchor);
  const ref = useRef<HTMLDivElement>(null);
  useViewportFit(ref, pop.shown, { side: "below", gap: 4, align: "end" });

  useEffect(() => {
    if (!anchor) return;
    function onMouseDown(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setAnchor(null);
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

  return (
    <span className="split">
      <button type="button" className="btn primary" aria-label={ariaLabel} title={ariaLabel} onClick={onClick}>
        {label}
      </button>
      <button
        type="button"
        className="btn primary split-t"
        title={menuLabel}
        aria-label={menuLabel}
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        <svg viewBox="0 0 24 24">
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
      {pop.shown && (
        <div className={`colpop on motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="menu" aria-label={menuLabel} style={{ width: scaled(230) }}>
          <div className="cp-b" style={{ padding: "4px 4px" }}>
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="cpr"
                onClick={() => {
                  setAnchor(null);
                  item.onClick();
                }}
              >
                <span className="cn">{item.label}</span>
                {item.hint && <span className="cs">{item.hint}</span>}
              </button>
            ))}
          </div>
        </div>
      )}
    </span>
  );
}
