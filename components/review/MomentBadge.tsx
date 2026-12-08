"use client";

import type { SharedCreative } from "@/hooks/use-shared-review";
import type { ReviewController } from "@/hooks/use-review-controller";
import { commentTime, formatVideoTime, isPinAnchor, isRegionAnchor } from "@/lib/annotations";
import { scrollToPost } from "@/components/creative-review/CommentsPanel";

// The whole comment picks its pin, area or moment, not only its badge
// (direct instruction, 8 Dec 2026: it took two clicks); a pin or area on a
// phone brings the artwork into view. Nothing for a comment with neither,
// or one on an earlier version.
export function pickFromCard(comment: SharedCreative["comments"][number], controller: ReviewController) {
  const pick = pickComment(comment, controller);
  if (!pick) return undefined;
  // Not a click on something of its own (Edit, a link, the badge).
  return (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest("button, a, textarea, input, select")) return;
    pick();
  };
}

export function pickComment(comment: SharedCreative["comments"][number], controller: ReviewController): (() => void) | undefined {
  const anchor = comment.anchor;
  if (isPinAnchor(anchor) || isRegionAnchor(anchor)) {
    if (!comment.on_shown_version) return undefined;
    return () => {
      controller.selectComment(comment.id, commentTime(anchor), anchor.slide);
      requestAnimationFrame(() => scrollToPost());
    };
  }
  const t = commentTime(anchor);
  if (t === null) return undefined;
  return () => controller.selectComment(comment.id, t, (comment.anchor as { slide?: number } | null)?.slide);
}

// On the review link, a comment made at a moment in the video shows it
// ("0:12"); clicking goes to that moment.
export function MomentBadge({
  comment,
  controller,
}: {
  comment: SharedCreative["comments"][number];
  controller: ReviewController;
}) {
  const anchor = comment.anchor;
  // A pin or area on the artwork (phase184): "Pin 2", which picks it out
  // there and goes to its slide; one on an earlier version isn't drawn.
  if (isPinAnchor(anchor) || isRegionAnchor(anchor)) {
    const label = `${anchor.type === "pin" ? "Pin" : "Area"} ${anchor.n}`;
    const icon =
      anchor.type === "pin" ? (
        <svg viewBox="0 0 24 24">
          <path d="M12 21s7-6.5 7-11a7 7 0 1 0-14 0c0 4.5 7 11 7 11z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24">
          <rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="4 3" />
        </svg>
      );
    return comment.on_shown_version ? (
      <button
        type="button"
        className="anchor pin-a"
        aria-label={`Show ${label}`}
        onClick={pickComment(comment, controller)}
      >
        {icon}
        {label}
      </button>
    ) : (
      <span className="anchor pin-a">
        {icon}
        {label}, on an earlier version
      </span>
    );
  }
  const t = commentTime(anchor);
  if (t === null) return null;
  return (
    <button
      type="button"
      className="anchor time-a"
      aria-label={`Go to ${formatVideoTime(t)}`}
      onClick={() => controller.selectComment(comment.id, t, (comment.anchor as { slide?: number } | null)?.slide)}
    >
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      {formatVideoTime(t)}
    </button>
  );
}
