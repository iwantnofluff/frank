import type { SharedCreative } from "@/hooks/use-shared-review";
import { isSignedOff, STAGE } from "@/lib/stage-labels";

// Where a post sits in a review link's list (direct instruction): what the
// client still has to look at first, then what they've commented on, then
// what's approved.
export type ReviewGroup = "to_review" | "commented" | "approved";

// Commented while the client's feedback is still to be worked on; once a
// new version is up, it's theirs to review again (direct instruction).
export function reviewGroup(c: SharedCreative): ReviewGroup {
  if (isSignedOff(c.stage)) return "approved";
  const commented = c.awaiting_rework ?? c.comments.some((m) => m.from_client);
  return commented ? "commented" : "to_review";
}

// How far back the list's Approved goes (direct instruction: a project's
// approved posts would make the list too long after a while): the
// workspace's choice in Preferences (phase92), null for Always, 14 by
// default. A post this link was made for stays, however long ago it was
// approved, and so does one with no approval date to judge by.
export const DEFAULT_APPROVED_DAYS = 14;

export interface ReviewSection {
  id: "sent" | "also" | "waiting" | "early" | "approved";
  label: string;
  items: SharedCreative[];
}

// The list's sections, one level of heading (direct instruction): a link
// made for particular posts has Sent for review, then Also waiting for your
// review (the project's other posts in Client Review, phase69); a link to
// the whole project has Waiting for your review. Each lists what's still to
// review before what the client has commented on. Posts shared before
// Client Review (phase150: any status can be shared) come next, as Not
// ready for review yet: theirs to read, not comment on. Approved comes
// last, newest first, only the last approvedDays (all of them when null).
// Empty sections are left out. The page steps through posts in this order.
// held: the other posts whose feedback the client gave and the team
// hasn't worked on yet, left out of Also waiting for your review until a
// new version is up (direct instruction). Read when the page opens, so a
// post the client comments on now stays in the list until it's reloaded.
export function reviewSections(
  all: SharedCreative[],
  sentIds: Set<string>,
  now: number,
  approvedDays: number | null = DEFAULT_APPROVED_DAYS,
  held: Set<string> = new Set(),
): ReviewSection[] {
  const toReviewFirst = (list: SharedCreative[]) => [
    ...list.filter((c) => reviewGroup(c) === "to_review"),
    ...list.filter((c) => reviewGroup(c) === "commented"),
  ];
  const inReview = all.filter((c) => c.stage === STAGE.review);
  const early = all.filter((c) => c.stage < STAGE.review);
  const cutoff = approvedDays === null ? -Infinity : now - approvedDays * 86_400_000;
  const approved = all
    .filter((c) => isSignedOff(c.stage) && (sentIds.has(c.id) || c.approved_at === null || Date.parse(c.approved_at) >= cutoff))
    .sort((a, b) => (b.approved_at ?? "").localeCompare(a.approved_at ?? ""));
  const sections: ReviewSection[] = sentIds.size
    ? [
        { id: "sent", label: "Sent for review", items: toReviewFirst(inReview.filter((c) => sentIds.has(c.id))) },
        { id: "also", label: "Also waiting for your review", items: toReviewFirst(inReview.filter((c) => !sentIds.has(c.id) && !held.has(c.id))) },
      ]
    : [{ id: "waiting", label: "Waiting for your review", items: toReviewFirst(inReview) }];
  sections.push({ id: "early", label: "Not ready for review yet", items: early });
  sections.push({ id: "approved", label: "Approved", items: approved });
  return sections.filter((s) => s.items.length);
}
