"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// Left and right arrows, a "2 / 5" count and dots over a carousel's image
// (the post page and the review link). Not in the prototype, which has no
// carousel viewer — docs/parity-gaps.md. Several stories (direct
// instruction) get Instagram's bars along the top instead of the count and
// dots, one per story; a single story has none. On a touch screen a
// sideways swipe over the slide moves too (direct instruction, 6 Dec 2026),
// but not while a pin or area is being placed, nor along a video's controls.
export function CarouselNav({
  index,
  count,
  onChange,
  overVideo = false,
  story = false,
}: {
  index: number;
  count: number;
  onChange: (index: number) => void;
  // A video slide: the dots sit above its controls, not on them.
  overVideo?: boolean;
  story?: boolean;
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  // Under the picture, where the post's layout has a place for the dots
  // (PlatformPost's .pp-dots, direct instruction, 13 Dec 2026: Instagram
  // puts them there); over it elsewhere, as Fullscreen.
  const [dotsAt, setDotsAt] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setDotsAt(anchor.current?.closest(".ig")?.querySelector<HTMLElement>(".pp-dots") ?? null);
  }, [count]);
  const latest = useRef({ index, count, onChange });
  useEffect(() => {
    latest.current = { index, count, onChange };
  });
  useEffect(() => {
    const box = anchor.current?.parentElement;
    if (!box || count < 2) return;
    let from: { x: number; y: number } | null = null;
    function start(e: TouchEvent) {
      from = null;
      if (e.touches.length !== 1 || box!.querySelector(".annot-layer.active")) return;
      const target = e.target as Element;
      if (target.closest("button, a, input, textarea, select")) return;
      const t = e.touches[0];
      // A video's own controls, along its foot.
      if (target instanceof HTMLVideoElement && t.clientY > target.getBoundingClientRect().bottom - 56) return;
      from = { x: t.clientX, y: t.clientY };
    }
    function move(e: TouchEvent) {
      // Two fingers are a pinch, not a swipe.
      if (e.touches.length > 1) from = null;
    }
    function end(e: TouchEvent) {
      const f = from;
      from = null;
      const t = e.changedTouches[0];
      if (!f || !t) return;
      const dx = t.clientX - f.x;
      const dy = t.clientY - f.y;
      if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const { index: at, count: n, onChange: go } = latest.current;
      const next = dx < 0 ? at + 1 : at - 1;
      if (next >= 0 && next < n) go(next);
    }
    box.addEventListener("touchstart", start, { passive: true });
    box.addEventListener("touchmove", move, { passive: true });
    box.addEventListener("touchend", end);
    return () => {
      box.removeEventListener("touchstart", start);
      box.removeEventListener("touchmove", move);
      box.removeEventListener("touchend", end);
    };
  }, [count]);

  if (count < 2) return null;
  const noun = story ? "story" : "slide";
  return (
    <>
      {/* Where the swipe is listened for: the slide's box around it. */}
      <span ref={anchor} hidden />
      <button
        type="button"
        className="car-arrow prev"
        aria-label={`Previous ${noun}`}
        disabled={index === 0}
        onClick={(e) => {
          e.stopPropagation();
          onChange(index - 1);
        }}
      >
        <svg viewBox="0 0 24 24">
          <path d="M15 18l-6-6 6-6" />
        </svg>
      </button>
      <button
        type="button"
        className="car-arrow next"
        aria-label={`Next ${noun}`}
        disabled={index === count - 1}
        onClick={(e) => {
          e.stopPropagation();
          onChange(index + 1);
        }}
      >
        <svg viewBox="0 0 24 24">
          <path d="M9 18l6-6-6-6" />
        </svg>
      </button>
      {story ? (
        <div className="story-bars" role="status" aria-label={`Story ${index + 1} of ${count}`}>
          {Array.from({ length: count }, (_, i) => (
            <i key={i} className={i <= index ? "on" : ""} />
          ))}
        </div>
      ) : (
        <>
          <span className="car-count" aria-live="polite">
            {index + 1} / {count}
          </span>
          {dotsAt ? (
            createPortal(
              Array.from({ length: count }, (_, i) => <i key={i} className={i === index ? "on" : ""} />),
              dotsAt,
            )
          ) : (
            <div className={`car-dots${overVideo ? " over-video" : ""}`} aria-hidden="true">
              {Array.from({ length: count }, (_, i) => (
                <i key={i} className={i === index ? "on" : ""} />
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
