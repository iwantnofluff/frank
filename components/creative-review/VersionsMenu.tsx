"use client";

import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";

// A post's versions in one button (direct instruction, 10 Dec 2026), as a
// table's Filters are (FiltersMenu): Creative, Thumbnail, Copy, Text on
// Image and VO, each as its picker was, in a small menu. While any shows an
// earlier version, Reset before it (direct instruction) puts them all back
// to the latest. The
// button lights up for a moment when a comment brings up another version.
export function VersionsMenu({
  old,
  flashAt,
  onReset,
  children,
}: {
  old: boolean;
  // When a comment last brought up another version, for the button's light.
  flashAt: number | null;
  onReset: () => void;
  children: React.ReactNode;
}) {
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

  return (
    <div className="vmenu">
      {old && (
        <button type="button" className="vreset" onClick={onReset} title="Show the latest of every version">
          Reset
        </button>
      )}
      <button
        ref={triggerRef}
        key={flashAt ?? 0}
        type="button"
        className={`btn filtersbtn vmenu-btn${flashAt ? " vflash" : ""}`}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        aria-label="Versions"
        title="Versions"
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 6h16M7 12h10M10 18h4" />
        </svg>
        <span className="vmenu-l">Versions</span>
      </button>
      {pop.shown && (
        <div className={`colpop on filterspop vmenu-pop motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="dialog" aria-label="Versions">
          <div className="cp-b">{children}</div>
        </div>
      )}
    </div>
  );
}
