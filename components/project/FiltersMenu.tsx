"use client";

import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";

// A table's filters in one button on a narrower window (direct instruction,
// 2 Dec 2026: the toolbar wrapped onto a second line): Status, Platform and
// Active/Archived, each as it is in the toolbar, in a small menu. A dot on
// the button while any of them isn't at its usual setting.
export function FiltersMenu({ active, children }: { active: boolean; children: React.ReactNode }) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const pop = usePresence(anchor);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useViewportFit(ref, pop.shown, { side: "below", gap: 4, align: "end" });

  useEffect(() => {
    if (!anchor) return;
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      // Status's own list opens from inside this menu, so a click in it
      // stays here too.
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

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="btn sm filtersbtn"
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        aria-label={active ? "Filters, some on" : "Filters"}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        Filters
        {active && <span className="filters-dot" aria-hidden="true" />}
      </button>
      {pop.shown && (
        <div className={`colpop on filterspop motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="dialog" aria-label="Filters">
          <div className="cp-b">{children}</div>
        </div>
      )}
    </>
  );
}
