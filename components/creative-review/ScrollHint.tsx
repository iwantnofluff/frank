"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { copyFieldsFor, hasVideoFormat } from "@/lib/formats";

// The note on scrolling a review's phone (direct instruction): no longer a
// line under it, but a small label that follows the pointer while it's
// over the phone, for any format that takes a caption, written yet or not;
// a video's says it plays too. Only when the phone's screen has more to
// scroll to; gone once it's scrolled, until the pointer comes back.
// Nothing for a format with no caption.
export function ScrollHint({ formats, children }: { formats: string[]; children: React.ReactNode }) {
  const label = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState(false);
  // Where the pointer is, for the label's first frame as it appears.
  const [at, setAt] = useState({ x: 0, y: 0 });
  if (!copyFieldsFor(formats).includes("caption")) return <>{children}</>;
  // Moved straight on the element, so following the pointer doesn't redraw
  // the phone.
  const follow = (e: React.MouseEvent) => {
    if (label.current) label.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`;
  };
  return (
    <div
      className="scrollhint-area"
      onMouseEnter={(e) => {
        // Only when there's something to scroll to (direct instruction):
        // the phone's screen taller inside than it shows.
        const screen = e.currentTarget.querySelector<HTMLElement>(".pf-scroll");
        if (!screen || screen.scrollHeight <= screen.clientHeight + 1) return;
        setAt({ x: e.clientX, y: e.clientY });
        setShown(true);
      }}
      onMouseMove={follow}
      onMouseLeave={() => setShown(false)}
      onWheel={() => setShown(false)}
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
            {hasVideoFormat(formats) ? "Scroll to read the caption or play the video" : "Scroll to read the caption"}
          </span>,
          document.body,
        )}
    </div>
  );
}
