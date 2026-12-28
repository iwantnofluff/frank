import { formatWhen } from "@/lib/comment-display";

// On a comment that isn't being acted on (phase254), for the team and the
// client alike: why, if they said, under its words; and who closed it, or
// marked one Done, and when, small, after Private or Public at its foot.
export function ClosedReason({ reason }: { reason: string | null }) {
  return reason ? <p className="cmt-closed-why">{reason}</p> : null;
}

export function SettledBy({ closed, by, at }: { closed: boolean; by: string | null; at: string }) {
  return (
    <span className="cmt-closed">
      {closed ? "Closed" : "Done"}
      {by ? ` by ${by}` : ""}, {formatWhen(at)}
    </span>
  );
}
