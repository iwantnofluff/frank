import { formatWhen } from "@/lib/comment-display";

// On a comment that isn't being acted on (phase254), for the team and the
// client alike: why, if they said, under its words; and who closed it and
// when, small, after Private or Public at its foot.
export function ClosedReason({ reason }: { reason: string | null }) {
  return reason ? <p className="cmt-closed-why">{reason}</p> : null;
}

export function ClosedBy({ by, at }: { by: string | null; at: string }) {
  return (
    <span className="cmt-closed">
      Closed{by ? ` by ${by}` : ""}, {formatWhen(at)}
    </span>
  );
}
