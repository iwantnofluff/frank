"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

// Hiding the comments (decided directly, 5 Dec 2026): on a computer, the
// post's page and the review link fold the comments into a slim tab on the
// right with the open count, the post taking the room; the header's button
// hides them, the tab or C brings them back. Remembered in this browser,
// for this person only, across posts and visits. A phone has its comments
// under the post, so none of this.

const HIDDEN_KEY = "frank.commentsHidden";

// Read with the server seeing them shown (it has no storage), so the first
// drawing matches; kept in memory where there's no storage either.
const listeners = new Set<() => void>();
let memory = false;
function readHidden(): boolean {
  try {
    return window.localStorage.getItem(HIDDEN_KEY) === "1";
  } catch {
    return memory;
  }
}
export function setCommentsHidden(hidden: boolean) {
  memory = hidden;
  try {
    if (hidden) window.localStorage.setItem(HIDDEN_KEY, "1");
    else window.localStorage.removeItem(HIDDEN_KEY);
  } catch {
    // No storage: for this visit only.
  }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// Read now, outside drawing (a pin picked brings them back).
export function commentsHiddenNow(): boolean {
  return readHidden();
}

export function useCommentsHidden(): boolean {
  return useSyncExternalStore(subscribe, readHidden, () => false);
}

// C hides or shows them, but not while typing (or with a modifier, or in a
// window over the page). `toggle` in place of the remembered choice
// (Fullscreen's own).
export function useCommentsShortcut(on: boolean, toggle?: () => void) {
  useEffect(() => {
    if (!on) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "c" && e.key !== "C") return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (!toggle && document.querySelector(".scrim, [role='dialog']")) return;
      e.preventDefault();
      if (toggle) toggle();
      else setCommentsHidden(!readHidden());
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [on, toggle]);
}

// In the comments' header, after the filter. `onHide` in place of the
// remembered choice (Fullscreen's own).
export function HideCommentsButton({ onHide }: { onHide?: () => void }) {
  return (
    <button
      type="button"
      className="cmts-hide"
      aria-label="Hide comments"
      title="Hide comments (C)"
      onClick={() => (onHide ? onHide() : setCommentsHidden(true))}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <path d="M15 4v16" />
        <path d="M8 10l2 2-2 2" />
      </svg>
    </button>
  );
}

// What's left of them: the comment icon and how many are open, which
// pulses when one arrives while they're hidden.
export function CommentsRail({ open, onShow }: { open: number; onShow?: () => void }) {
  const [first] = useState(open);
  return (
    <button
      type="button"
      className="cmts-rail"
      aria-label={`Show comments, ${open} open`}
      title="Show comments (C)"
      onClick={() => (onShow ? onShow() : setCommentsHidden(false))}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
      {open > 0 && (
        <span key={open} className={`cmts-rail-n${open !== first ? " bump" : ""}`}>
          {open}
        </span>
      )}
    </button>
  );
}
