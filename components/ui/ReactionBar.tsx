"use client";

import { whoReacted, type CommentReactions, type ReactionKind } from "@/lib/comment-reactions";

const THUMB = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M7 22V11l5-9a2.5 2.5 0 0 1 2.5 3.2L13.5 9H20a2 2 0 0 1 2 2.4l-1.7 8A2 2 0 0 1 18.3 21H7z" />
    <path d="M7 11H4a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h3" />
  </svg>
);

// A comment's or reply's thumbs up and down (phase223, direct instruction,
// 16 Dec 2026), under its words at the left: each with how many, the
// viewer's own filled; who, on hover. Without onToggle (a guest who hasn't
// picked their name), they still show who, and say how to join in.
export function ReactionBar({
  reactions,
  onToggle,
  blockedReason,
  readOnly = false,
}: {
  reactions: CommentReactions;
  // A resolved thread's: only Reopen is pressed there (direct
  // instruction), so its thumbs are counts alone, none when nobody gave one.
  readOnly?: boolean;
  onToggle?: (kind: ReactionKind) => void;
  // Why pressing does nothing yet, said on hover.
  blockedReason?: string;
}) {
  const button = (kind: ReactionKind) => {
    const names = reactions[kind];
    const label = kind === "up" ? "Thumbs up" : "Thumbs down";
    const who = names.length ? whoReacted(names) : null;
    if (readOnly) {
      return names.length ? (
        <span className={`rx-btn still${kind === "down" ? " down" : ""}`} aria-label={`${label}, ${names.length}: ${who}`} data-who={who!} tabIndex={0}>
          <span className="rx-icon">{THUMB}</span>
          <span className="rx-n">{names.length}</span>
        </span>
      ) : null;
    }
    return (
      <button
        type="button"
        className={`rx-btn${kind === "down" ? " down" : ""}`}
        aria-pressed={reactions.mine === kind}
        aria-disabled={!onToggle || undefined}
        aria-label={`${label}${names.length ? `, ${names.length}: ${who}` : ""}`}
        data-who={who ?? (onToggle ? label : (blockedReason ?? label))}
        onClick={(e) => {
          e.stopPropagation();
          onToggle?.(kind);
        }}
      >
        <span className="rx-icon">{THUMB}</span>
        {names.length > 0 && <span className="rx-n">{names.length}</span>}
      </button>
    );
  };
  if (readOnly && !reactions.up.length && !reactions.down.length) return null;
  return (
    <div className="rx" role="group" aria-label="Reactions">
      {button("up")}
      {button("down")}
    </div>
  );
}
