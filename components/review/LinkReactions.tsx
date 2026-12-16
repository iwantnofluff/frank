"use client";

import { ReactionBar } from "@/components/ui/ReactionBar";
import { fromLinkReactions } from "@/lib/comment-reactions";
import type { SharedCreative } from "@/hooks/use-shared-review";
import type { ReviewController } from "@/hooks/use-review-controller";

// A comment's thumbs on a review link (phase223), as on the post's page:
// pressed as the contact this browser picked, or, before they've picked,
// who's given them and how to join in.
export function LinkReactions({ comment, controller }: { comment: SharedCreative["comments"][number]; controller: ReviewController }) {
  if (comment.id.startsWith("pending-")) return null;
  const { reactor, react } = controller;
  return (
    <ReactionBar
      reactions={fromLinkReactions(comment.reactions, reactor?.name ?? null)}
      onToggle={reactor ? (kind) => react(comment.id, kind) : undefined}
      blockedReason="Pick who you are in the comment box to react"
    />
  );
}
