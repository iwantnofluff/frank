"use client";

import { useState } from "react";

// Closing a comment without doing it (phase254): a line on why, if they
// like, under the comment, then Close Comment. Escape or Cancel leaves it.
export function CloseCommentBox({
  clientSees,
  onClose,
  onCancel,
}: {
  // The comment's public: so is why it was closed.
  clientSees: boolean;
  onClose: (reason: string | null) => void;
  onCancel: () => void;
}) {
  const [reason, setReason] = useState("");
  return (
    <form
      className="closebox"
      onClick={(e) => e.stopPropagation()}
      onSubmit={(e) => {
        e.preventDefault();
        onClose(reason.trim() || null);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.stopPropagation();
        onCancel();
      }}
    >
      <input
        className="bin one"
        aria-label="Why it's being closed (optional)"
        placeholder="Why it isn’t being done (optional)"
        maxLength={200}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
        autoFocus
      />
      <span className="closebox-n">{clientSees ? "The client sees this" : "Only your team sees this"}</span>
      <div className="closebox-f">
        <button type="button" className="btn sm" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn sm primary">
          Close Comment
        </button>
      </div>
    </form>
  );
}
