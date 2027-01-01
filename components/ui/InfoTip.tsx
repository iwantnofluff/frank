"use client";

import { useDisplayScale } from "@/components/app-shell/DisplaySize";
import { useId, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

const WIDTH = 280;

// A small i beside a heading (direct instruction, 28 Dec 2026: in place of
// a long paragraph under it), its note shown on hover, focus or a tap, in
// the panel Analytics' numbers use. Drawn over the page, so nothing that
// scrolls can clip it.
export function InfoTip({ about, children }: { about: string; children: ReactNode }) {
  const width = WIDTH * useDisplayScale();
  const id = useId();
  const [at, setAt] = useState<{ left: number; top: number; above: boolean } | null>(null);
  const show = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const left = Math.min(Math.max(12, r.left + r.width / 2 - width / 2), window.innerWidth - width - 12);
    const above = r.bottom + 170 > window.innerHeight;
    setAt({ left, top: above ? r.top - 8 : r.bottom + 8, above });
  };
  return (
    <button
      type="button"
      className="infotip"
      aria-label={`About ${about}`}
      aria-describedby={at ? id : undefined}
      onMouseEnter={(e) => show(e.currentTarget)}
      onMouseLeave={() => setAt(null)}
      onFocus={(e) => show(e.currentTarget)}
      onBlur={() => setAt(null)}
      onClick={(e) => show(e.currentTarget)}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 8h.01" />
      </svg>
      {at &&
        createPortal(
          <div id={id} role="tooltip" className={`an-tip infonote${at.above ? " above" : ""}`} style={{ left: at.left, top: at.top, width }}>
            {children}
          </div>,
          document.body,
        )}
    </button>
  );
}
