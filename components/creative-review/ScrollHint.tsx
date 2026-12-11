"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { copyFieldsFor } from "@/lib/formats";

// The note on scrolling a review's phone (direct instruction): no longer a
// line under it, but a small label that follows the pointer while it's
// over the phone, for any format that takes a caption, written yet or not.
// Only when the phone's screen has more to scroll to; gone once it's
// scrolled, until the pointer comes back. A Reel filling the phone's
// screen covers its caption, so it says to collapse it first (direct
// instruction, 10 Dec 2026). Nothing for a format with no caption.
export function ScrollHint({ formats, children }: { formats: string[]; children: React.ReactNode }) {
  const label = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  // Where the pointer is, for the label's first frame as it appears.
  const [at, setAt] = useState({ x: 0, y: 0 });
  // A video filling the phone's screen, its caption behind it.
  const [full, setFull] = useState(false);
  // Scrolled away (onWheel) until the pointer leaves.
  const dismissed = useRef(false);
  // A caption, or an ad's primary text, its Caption A (reported directly,
  // 11 Dec 2026: a Meta ad had no label).
  const fields = copyFieldsFor(formats);
  if (!fields.includes("caption") && !fields.includes("primary")) return <>{children}</>;
  // Shown when the phone's screen has more to scroll to, or a video fills
  // it; checked as the pointer moves, since a Reel is expanded and
  // collapsed under it.
  const check = (e: React.MouseEvent<HTMLDivElement>) => {
    const nowFull = !!e.currentTarget.querySelector(".vplayer.full");
    const screen = e.currentTarget.querySelector<HTMLElement>(".pf-scroll");
    const scrolls = !!screen && screen.scrollHeight > screen.clientHeight + 1;
    const want = !dismissed.current && (nowFull || scrolls);
    if (nowFull !== full) setFull(nowFull);
    if (want !== shown) {
      if (want) setAt({ x: e.clientX, y: e.clientY });
      setShown(want);
    }
  };
  // Moved straight on the element, so following the pointer doesn't redraw
  // the phone.
  const follow = (e: React.MouseEvent<HTMLDivElement>) => {
    if (label.current) label.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
    check(e);
  };
  return (
    <div
      className="scrollhint-area"
      onMouseEnter={(e) => {
        dismissed.current = false;
        check(e);
      }}
      onMouseMove={follow}
      onMouseLeave={() => setShown(false)}
      onWheel={() => {
        dismissed.current = true;
        setShown(false);
      }}
    >
      {children}
      {/* Drawn on the page itself, so a moved or scaled panel around the
          phone can't put it out of step with the pointer. */}
      {shown &&
        createPortal(
          <span
            ref={label}
            className="scrollhint-tip"
            aria-hidden="true"
            style={{ transform: `translate(${at.x + 14}px, ${at.y + 16}px)` }}
          >
            <svg viewBox="0 0 24 24">
              <path d="M12 5v14M6 13l6 6 6-6" />
            </svg>
            {full ? "Collapse and scroll to read the caption" : "Scroll to read the caption"}
          </span>,
          document.body,
        )}
    </div>
  );
}
