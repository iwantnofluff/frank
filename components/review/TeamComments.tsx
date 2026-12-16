"use client";

import { useQuery } from "@tanstack/react-query";
import { creativeQuery } from "@/hooks/use-creative";
import { useReviewViewer } from "@/hooks/use-review-viewer";
import { CommentsPanel } from "@/components/creative-review/CommentsPanel";
import { useComments, useLiveComments } from "@/hooks/use-comments";
import { useCreativeVersions } from "@/hooks/use-creative-versions";
import { isPinAnchor, isRegionAnchor, type PinAnchor, type RegionAnchor } from "@/lib/annotations";
import type { ReviewController } from "@/hooks/use-review-controller";
import type { ReviewMark } from "./ReviewMedia";

// The workspace's team, signed in, on a review link (phase150, direct
// instruction: the team comments from the link without opening Frank). The
// post's own comments, as on its page in Frank: Private ones too, the
// Private switch, On behalf of the client and @mentions, in place of the
// link's list and its name picker. Approve at Client, as on its page, for
// the client when On behalf of them is ticked (phase222). Only when they
// can see the post themselves; otherwise the link's own view.
export function useTeamOnPost(creativeId: string | undefined): boolean {
  const { data: viewer } = useReviewViewer();
  const { data } = useQuery({ ...creativeQuery(creativeId ?? ""), enabled: !!creativeId && !!viewer?.isTeam });
  return !!viewer?.isTeam && !!creativeId && data?.id === creativeId;
}

// The pins and areas on the version the link shows, from the team's own
// list, Private ones included (phase184), and that version.
export function useTeamMarks(creativeId: string | undefined, enabled: boolean) {
  const { data: comments } = useComments(enabled && creativeId ? creativeId : "");
  const { data: versions } = useCreativeVersions(enabled && creativeId ? creativeId : "");
  const latestVersionId = versions?.[0]?.id ?? null;
  const marks: ReviewMark[] | undefined = enabled
    ? (comments ?? []).flatMap((c) =>
        latestVersionId && c.creative_version_id === latestVersionId && (isPinAnchor(c.anchor) || isRegionAnchor(c.anchor))
          ? [{ commentId: c.id, anchor: c.anchor as PinAnchor | RegionAnchor, resolved: !!c.resolved_at }]
          : [],
      )
    : undefined;
  return { marks, latestVersionId };
}

export function TeamComments({
  creativeId,
  controller,
  canAnnotate = false,
  hideable = false,
}: {
  creativeId: string;
  controller: ReviewController;
  // A button to fold the comments away (CommentsToggle).
  hideable?: boolean;
  // Pin and Area, on a computer with a picture to place them on (phase184).
  canAnnotate?: boolean;
}) {
  // Kept live, as on the post's page (direct instruction: a resolve showed
  // here only after a long wait).
  useLiveComments(creativeId);
  const { latestVersionId } = useTeamMarks(creativeId, true);
  const { data: viewer } = useReviewViewer();
  return (
    <div className="rv-team">
      <CommentsPanel
        creativeId={creativeId}
        toolMode={controller.toolMode}
        onToolModeChange={controller.setToolMode}
        canAnnotate={canAnnotate}
        highlightedCommentId={controller.highlightedCommentId}
        onHighlight={controller.setHighlightedCommentId}
        creativeVersionId={latestVersionId}
        draft={controller.mark ? { anchor: controller.mark, creativeVersionId: latestVersionId } : null}
        onClearDraft={() => controller.setMark(null)}
        hideable={hideable}
        commentingAs={viewer?.name ?? viewer?.email}
      />
    </div>
  );
}
