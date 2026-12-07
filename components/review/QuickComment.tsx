"use client";

import { createContext, useContext, useEffect, useSyncExternalStore } from "react";

// A comment without scrolling down to the box (direct instruction, 3 Dec
// 2026): on a phone, a speech bubble over the artwork's top right (under a
// Reel's Expand, and its Collapse when expanded) brings the page's own
// comment box to the top of the screen, with a Close above it; posting
// puts it back. The same box, so what's typed, Private, On behalf and the
// video's moment carry over. On the post's page in Frank and on a review
// link, for anyone who can comment there.

// Whether this layout has the bubble: a phone's (MobilePost, MobileReview).
export const QuickCommentContext = createContext(false);

// The comment boxes a phone shows: the post's page in Frank, a review
// link visitor's, and the team's own on a link. CSS floats the same ones.
const BOX = '.mpost textarea[placeholder="Add a comment…"], .m-bar textarea, .rv-team aside > .composer textarea';

// Posted from any comment box (CommentsPanel's Composer, GuestComposer).
export const COMMENT_POSTED = "frank:comment-posted";
export function commentPosted() {
  window.dispatchEvent(new Event(COMMENT_POSTED));
}

// Opened from the bubble: a message left by the box goes (use-dictate).
export const QUICK_COMMENT_OPENED = "frank:quick-comment-opened";

let open = false;
const listeners = new Set<() => void>();
function setOpen(next: boolean) {
  if (open === next) return;
  open = next;
  document.body.classList.toggle("qcomment", next);
  listeners.forEach((l) => l());
}
// Put back where it lives on the page: Pin or Area picked from it, so the
// post it covered can be pinned (direct instruction, 7 Dec 2026).
export function closeQuickComment() {
  setOpen(false);
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function openQuickComment() {
  const box = document.querySelector<HTMLTextAreaElement>(BOX);
  if (!box) {
    // No box here (a visitor who can't comment): the comments instead.
    document.querySelector(".mpost .cmt, .m-cmt, .rv-team .cmt")?.scrollIntoView({ behavior: "smooth", block: "start" });
    return;
  }
  // Under Frank's own top bar when it's showing; at the top of the screen
  // over an expanded video, which covers it.
  const bar = document.querySelector(".vplayer.full") ? null : document.querySelector(".topbar");
  const top = bar ? Math.max(0, bar.getBoundingClientRect().bottom) : 0;
  document.body.style.setProperty("--qc-top", `${Math.round(top)}px`);
  setOpen(true);
  window.dispatchEvent(new Event(QUICK_COMMENT_OPENED));
  box.focus({ preventScroll: true });
}

export function QuickCommentButton({ className = "" }: { className?: string }) {
  const on = useContext(QuickCommentContext);
  if (!on) return null;
  return (
    <button
      type="button"
      className={`qcmt-btn ${className}`.trim()}
      aria-label="Comment"
      title="Comment"
      onClick={(e) => {
        e.stopPropagation();
        openQuickComment();
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.9 8.9 0 0 1-3.8-.9L3 20.5l1.5-4.4A8.4 8.4 0 0 1 12 3.1a8.4 8.4 0 0 1 9 8.4z" />
      </svg>
    </button>
  );
}

// The Close over the floated box, once per phone layout; it also puts the
// box back once a comment's posted, and when the layout goes.
export function QuickCommentBar() {
  const isOpen = useSyncExternalStore(
    subscribe,
    () => open,
    () => false,
  );
  useEffect(() => {
    const close = () => setOpen(false);
    window.addEventListener(COMMENT_POSTED, close);
    return () => {
      window.removeEventListener(COMMENT_POSTED, close);
      close();
    };
  }, []);
  if (!isOpen) return null;
  return (
    <div className="qcmt-head">
      <b>Comment</b>
      <button type="button" className="qcmt-x" aria-label="Close the comment box" onClick={() => setOpen(false)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </button>
    </div>
  );
}
