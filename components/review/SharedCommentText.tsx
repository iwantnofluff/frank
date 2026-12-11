"use client";

import { useState } from "react";
import { CommentBody, EditCommentButton } from "@/components/creative-review/CommentBody";
import { useGuestEditKeysStore } from "@/store/guest-edit-keys-store";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import type { SharedCreative } from "@/hooks/use-shared-review";
import type { ReviewController } from "@/hooks/use-review-controller";
import { STAGE } from "@/lib/stage-labels";

// A comment's words on a review link, with Edit (phase75) and Delete
// (phase215) when this browser made it: a guest's edit key is kept in the
// browser that posted it.
export function SharedCommentText({
  comment,
  controller,
}: {
  comment: SharedCreative["comments"][number];
  controller: ReviewController;
}) {
  const mine = useGuestEditKeysStore((s) => !!s.keys[comment.id]);
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const atReview = controller.active?.stage === STAGE.review;
  return (
    <>
      <CommentBody
        body={comment.body}
        editedAt={comment.edited_at}
        editing={editing}
        onEditingChange={setEditing}
        onSave={(body) => controller.editComment.mutateAsync({ commentId: comment.id, body })}
      />
      {/* Only while the post is in Client Review (phase150). */}
      {mine && !editing && atReview && (
        <span className="cedit-row">
          <EditCommentButton className="cedit-btn" onClick={() => setEditing(true)} />
          <button
            type="button"
            className="cedit-btn"
            aria-label="Delete comment"
            onClick={(e) => {
              e.stopPropagation();
              setDeleting(true);
            }}
          >
            Delete
          </button>
        </span>
      )}
      {/* Its clicks kept from the comment's card, which picks it. */}
      {deleting && (
        <span onClick={(e) => e.stopPropagation()}>
          <ConfirmDialog
            title="Delete Comment?"
            message="Your comment will be gone for everyone. It can't be undone."
            confirmLabel="Delete"
            pendingLabel="Deleting…"
            isPending={controller.deleteComment.isPending}
            error={controller.deleteComment.error}
            errorFallback="Couldn't delete it"
            onConfirm={() => controller.deleteComment.mutate(comment.id, { onSuccess: () => setDeleting(false) })}
            onClose={() => {
              controller.deleteComment.reset();
              setDeleting(false);
            }}
          />
        </span>
      )}
    </>
  );
}
