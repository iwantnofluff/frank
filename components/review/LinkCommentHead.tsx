"use client";

import { CommentWhen } from "@/components/creative-review/CommentWhen";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { avatarColour } from "@/lib/avatar-colour";
import { formatWhen, initialsOf } from "@/lib/comment-display";
import type { SharedCreative } from "@/hooks/use-shared-review";

// A comment's author and time on a review link, as on the post's page in
// Frank (direct instruction: the two should match): initials in the
// person's colour, whose side they're on, or the client "via" whoever
// logged it (phase149), and "just now". The client's own show its logo
// (direct instruction, 24 Dec 2026).
export function LinkCommentHead({
  comment,
  avatarClass,
  clientName,
  agencyName,
  clientLogoUrl,
}: {
  comment: SharedCreative["comments"][number];
  avatarClass: string;
  clientName: string;
  agencyName: string;
  clientLogoUrl: string | null;
}) {
  const name = comment.author_name;
  const logo = comment.from_client ? clientLogoUrl : null;
  return (
    <>
      <PersonAvatar
        className={avatarClass}
        style={{ background: avatarColour(name) }}
        initials={initialsOf(name)}
        photoUrl={logo}
        logo={!!logo}
      />
      <b>
        {name}
        <span className="cmt-from"> {comment.via ?? `(${comment.from_client ? clientName : agencyName})`}</span>
      </b>
      <CommentWhen iso={comment.created_at} date={formatWhen(comment.created_at)} />
    </>
  );
}
