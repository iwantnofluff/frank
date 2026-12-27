"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";

// "Scroll for more" by the pointer, as the post page's ScrollHint is
// (direct instruction, 13 Dec 2026), for a row of columns that runs off to
// a side: the Board, and the Dashboard's Going Live. Where the pointer asks
// for it (`over`), when there's more to scroll to; gone once it's scrolled,
// until the pointer comes back. Spread `area` on the row, draw `label` in it.
export function useScrollTip(over: (target: Element, row: HTMLElement) => boolean) {
  const label = useRef<HTMLSpanElement>(null);
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  const scrolled = useRef(false);
  return {
    area: {
      onMouseMove: (e: React.MouseEvent<HTMLDivElement>) => {
        const el = e.currentTarget;
        const want = !scrolled.current && over(e.target as Element, el) && el.scrollWidth > el.clientWidth + 1;
        if (!want) {
          if (at) setAt(null);
        } else if (!at) setAt({ x: e.clientX, y: e.clientY });
        else if (label.current) label.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
      },
      onMouseLeave: () => {
        scrolled.current = false;
        setAt(null);
      },
      onScroll: () => {
        scrolled.current = true;
        setAt(null);
      },
    },
    label:
      at &&
      createPortal(
        <span ref={label} className="scrollhint-tip" aria-hidden="true" style={{ transform: `translate(${at.x + 14}px, ${at.y + 16}px)` }}>
          Scroll
          <svg viewBox="0 0 24 24">
            <path d="M5 12h14M9 8l-4 4 4 4M15 8l4 4-4 4" />
          </svg>
          for more
        </span>,
        document.body,
      ),
  };
}
