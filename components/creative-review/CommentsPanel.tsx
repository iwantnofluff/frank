"use client";

import { useICanApprove } from "@/hooks/use-approval-rights";
import { closeQuickComment } from "@/components/review/QuickComment";
import { PHONE_QUERY, usePhoneScreen } from "@/hooks/use-phone-screen";
import { commentPosted } from "@/components/review/QuickComment";
import { useDictate } from "./use-dictate";
import { useOpenAtNewest } from "./open-at-newest";
import { HideCommentsButton } from "@/components/review/CommentsToggle";
import { canApproveConcept, useApproveConcept } from "@/hooks/use-approve-concept";
import { canApprovePost, useApprovePost } from "@/hooks/use-approve-post";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useCreativeVersions } from "@/hooks/use-creative-versions";
import { useCopyVersions } from "@/hooks/use-copy-versions";
import { useProductionVersions, type ProductionVersion } from "@/hooks/use-production-versions";
import { useProjectSlack, useSlackConnection } from "@/hooks/use-slack";
import { COPY_FIELD_LABELS, copyFieldLabel } from "@/lib/formats";
import { errorMessage } from "@/lib/errors";
import { CommentWhen } from "./CommentWhen";
import { CommentBody, EditCommentButton } from "./CommentBody";
import { useEffect, useMemo, useState, useRef } from "react";
import { CLIENT_SOURCES, viaText } from "@/lib/comment-for-client";
import { formatWhen, initialsOf } from "@/lib/comment-display";
import { useProjectTeam, type TeamMember } from "@/hooks/use-project-discussion";
import { MentionPicker, useMentions } from "@/components/ui/mentions";
import { avatarColour } from "@/lib/avatar-colour";
import { useClientDetail } from "@/hooks/use-client";
import { PersonAvatar } from "@/components/ui/PersonAvatar";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { useCreative } from "@/hooks/use-creative";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useCommentReactions, useLiveCommentReactions, useToggleCommentReaction } from "@/hooks/use-comment-reactions";
import { useMyProfile } from "@/hooks/use-my-profile";
import { ReactionBar } from "@/components/ui/ReactionBar";
import { useScrollFade } from "@/components/ui/scroll-fade";
import { NO_REACTIONS, type CommentReactions, type ReactionKind } from "@/lib/comment-reactions";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useComments, useDeletedThreadHeads, type CommentRow } from "@/hooks/use-comments";
import { useCreateComment } from "@/hooks/use-create-comment";
import { CloseCommentBox } from "./CloseCommentBox";
import { ClosedReason, SettledBy } from "./ClosedNote";
import { useToggleCommentResolved } from "@/hooks/use-toggle-comment-resolved";
import { useEditComment } from "@/hooks/use-edit-comment";
import { useDeleteComment } from "@/hooks/use-delete-comment";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToggleCommentVisibility } from "@/hooks/use-toggle-comment-visibility";
import {
  commentTime,
  formatVideoTime,
  isHighlightAnchor,
  isPinAnchor,
  isRegionAnchor,
  isTimeAnchor,
  type CommentDraft,
} from "@/lib/annotations";
import type { ToolMode } from "@/components/creative-review/AnnotationLayer";

// A comment made at a moment in a video shows that moment ("0:12").
function TimeBadge({ anchor }: { anchor: CommentRow["anchor"] }) {
  const t = commentTime(anchor);
  if (t === null) return null;
  return (
    <span className="anchor time-a">
      <svg viewBox="0 0 24 24">
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </svg>
      {formatVideoTime(t)}
    </span>
  );
}

export function AnchorBadge({ anchor }: { anchor: CommentRow["anchor"] }) {
  if (isTimeAnchor(anchor)) return <TimeBadge anchor={anchor} />;
  if (isPinAnchor(anchor)) {
    return (
      <span className="anchor pin-a">
        <svg viewBox="0 0 24 24">
          <path d="M12 21s7-6.5 7-11a7 7 0 1 0-14 0c0 4.5 7 11 7 11z" />
        </svg>
        Pin {anchor.n}
        {commentTime(anchor) !== null && <> · {formatVideoTime(commentTime(anchor)!)}</>}
      </span>
    );
  }
  if (isRegionAnchor(anchor)) {
    return (
      <span className="anchor pin-a">
        <svg viewBox="0 0 24 24">
          <rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="4 3" />
        </svg>
        Area {anchor.n}
        {commentTime(anchor) !== null && <> · {formatVideoTime(commentTime(anchor)!)}</>}
      </span>
    );
  }
  if (isHighlightAnchor(anchor)) {
    // Text on Image's words (shown where the artwork goes until there is
    // some) say so, and which slide.
    const slide = (anchor as { slide?: number }).slide;
    return (
      <span className="anchor hl-a">
        {anchor.field === "slide_text" && <>Text on Image{slide ? `, Slide ${slide}` : ""}: </>}
        {anchor.field === "voiceover" && <>VO: </>}
        {/* A Meta ad's caption or headline (direct instruction, 17 Dec
            2026): which one. */}
        {/^(primary|headline)(_[a-j])?$/.test(anchor.field) && <>{copyFieldLabel(anchor.field, ["meta_feed"])}: </>}
        &ldquo;{anchor.quote}&rdquo;
      </span>
    );
  }
  return null;
}

// The version a comment was made on, and whether it's earlier than the newest.
interface VersionTag {
  label: string;
  old: boolean;
  // Every version it was made on, for its tooltip: "Creative V2 and Copy V1".
  named: string;
}

type Filter = "all" | "unresolved" | "resolved" | "closed" | "mine" | "internal";

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "unresolved", label: "Open" },
  { key: "resolved", label: "Done" },
  { key: "closed", label: "Closed" },
  { key: "mine", label: "Mine" },
  { key: "internal", label: "Private" },
];


interface ComposerSlack {
  channel: string;
  teamComments: boolean;
  includePrivate: boolean;
  clientActivity: boolean;
}

function Composer({
  onSubmit,
  showInternalToggle,
  lockedPrivate,
  placeholder,
  autoFocus,
  submitLabel = "Post",
  onCancel,
  moment = null,
  beside,
  team = [],
  draft = null,
  onClearDraft,
  clientName = null,
  slack = null,
  asked = false,
  tidyFor,
  tools,
  notices,
}: {
  // The team's: the post, so a spoken comment is tidied by Frank
  // (useDictate); a client dictates without it.
  tidyFor?: string;
  // Pin and Region, in the row above the box, with the mic after them
  // (direct instruction, 4 Dec 2026). None for a reply: its mic is by Reply.
  tools?: React.ReactNode;
  // Shown between that row and the box (an Approve that failed).
  notices?: React.ReactNode;
  // Opened from the table's Add Feedback (direct instruction): the box
  // focused.
  asked?: boolean;
  // The project's Slack channel and what it's sent, for the team's tick
  // (phase162); none without one, or for a client.
  slack?: ComposerSlack | null;
  // A pin, area or words placed (direct instruction: they come here to be
  // commented on), shown above the box with a way to take it off.
  draft?: CommentDraft | null;
  onClearDraft?: () => void;
  // For the team: the client's name, to log what the client said outside
  // Frank on their behalf (phase149). None for a client.
  clientName?: string | null;
  // The project's team, offered on @ (phase138); none for a client.
  team?: TeamMember[];
  // Another action beside Post (Approve Concept, phase115). Given whether
  // On behalf of the client is ticked (and its source), so Approve can be
  // the client's (phase222), and a way to untick it once done.
  beside?: React.ReactNode | ((client: { source: string | null } | null, done: () => void) => React.ReactNode);
  // A video paused at this moment: the comment is attached to it unless
  // the chip is turned off. Receives the moment it was posted at, or null.
  moment?: number | null;
  onSubmit: (
    body: string,
    visibility: "private" | "public",
    at: number | null,
    mentions: string[],
    // Logged for the client, and where they said it (phase149).
    client: { source: string | null } | null,
    // Sent to Slack (phase162).
    sendToSlack: boolean,
  ) => Promise<unknown>;
  showInternalToggle: boolean;
  lockedPrivate?: boolean;
  placeholder: string;
  autoFocus?: boolean;
  submitLabel?: string;
  // A reply's box: closed without replying (direct instruction, 16 Dec
  // 2026), by Cancel beside Reply or Escape.
  onCancel?: () => void;
}) {
  const { text: body, box, matches, onChange, pick, mentionsIn, reset, closePicker } = useMentions(team);
  const [internal, setInternal] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [forClient, setForClient] = useState(false);
  const [source, setSource] = useState("");
  // Sent to Slack, ticked as it starts (phase162).
  const [slackOn, setSlackOn] = useState(true);
  const dictate = useDictate({ text: body, onText: (t) => onChange(t, t.length), tidyFor });

  // Asked for from the table: into the box once, ready to type.
  useEffect(() => {
    if (!asked) return;
    box.current?.focus();
    box.current?.scrollIntoView({ block: "nearest" });
  }, [asked, box]);

  // Placed: straight into the box to say what it's about; on a phone,
  // brought back from the post to the middle of the screen (direct
  // instruction, 7 Dec 2026: Pin and Area on a phone).
  useEffect(() => {
    if (!draft) return;
    const phone = window.matchMedia(PHONE_QUERY).matches;
    box.current?.focus({ preventScroll: phone });
    if (phone) box.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [draft, box]);

  // Without the Private switch (a client), a comment is public, as the
  // database makes it; its placeholder shouldn't say Private meanwhile.
  // Words of the VO picked: Private, always (phase152), the VO being
  // the team's only.
  const onVo = !!draft && isHighlightAnchor(draft.anchor) && draft.anchor.field === "voiceover";
  const visibility: "private" | "public" = lockedPrivate || onVo
    ? "private"
    : showInternalToggle && internal
      ? "private"
      : "public";

  // Whether the project's Slack settings would send this one: only then is
  // there a tick, which can keep it out (direct instruction, phase162).
  const slackWould =
    !!slack && (clientName && forClient ? slack.clientActivity : slack.teamComments && (visibility === "public" || slack.includePrivate));

  async function handleSubmit() {
    if (!body.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(
        body.trim(),
        visibility,
        moment !== null && !draft ? moment : null,
        mentionsIn(body.trim()),
        clientName && forClient ? { source: source || null } : null,
        slackWould ? slackOn : true,
      );
      reset();
      // A box floated to the top (QuickComment) goes back.
      commentPosted();
      setSlackOn(true);
      // Back to the team's own comment: Private again, as it starts.
      if (forClient) setInternal(true);
      setForClient(false);
      setSource("");
    } catch (err) {
      // The database's own reason too (a Supabase error isn't an Error), not
      // only the fallback, so a refusal says why.
      setError(errorMessage(err, "Couldn't post that comment"));
    } finally {
      setSubmitting(false);
    }
  }

  // On a phone, Pin and Area go inside the box, so they float with it when
  // it's opened from the post (QuickComment), right over the artwork they
  // go on (direct instruction, 7 Dec 2026).
  const phone = usePhoneScreen();
  const toolRow =
    tools !== undefined ? (
      <div className="cmt-tools">
        {tools}
        {dictate.mic()}
      </div>
    ) : null;
  return (
    <>
    {!phone && toolRow}
    {notices}
    <div className="composer">
      {phone && toolRow}
      {draft && (
        <div className="cdraft">
          <AnchorBadge anchor={draft.anchor} />
          <button type="button" className="cdraft-x" aria-label="Remove it" title="Remove it" onClick={onClearDraft}>
            <svg viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
      )}
      <textarea
        ref={box}
        className="bin"
        rows={2}
        // A paused video's moment in the box itself (direct instruction, 11
        // Dec 2026), the comment always made at it: "Add a comment at 0:21…".
        // The post's own box, not a reply's: found by this, as its words
        // change with a paused video's moment (QuickComment, the phone's
        // jump to it).
        data-box={placeholder === "Add a comment…" ? "main" : undefined}
        placeholder={draft ? "Say what this is about…" : moment !== null ? `${placeholder.replace(/…$/, "")} at ${formatVideoTime(moment)}…` : placeholder}
        value={body}
        onChange={(e) => onChange(e.target.value, e.target.selectionStart)}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          // A mention list open: that first; then a reply's box closes.
          if (matches.length) closePicker();
          else if (onCancel) {
            e.stopPropagation();
            onCancel();
          }
        }}
        autoFocus={autoFocus}
      />
      <MentionPicker matches={matches} onPick={pick} />
      {/* The options in a row, wrapping in a narrow panel, then Approve
          Concept and Post on their own line, at the left (direct
          instruction). */}
      <div className="cf opts">
        {onVo && showInternalToggle ? (
          <span className="intog">Private (the VO is for your team only)</span>
        ) : showInternalToggle && !lockedPrivate ? (
          <label className="intog">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
            />
            <span className="lockic">
              <svg viewBox="0 0 24 24">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
            </span>
            Private
          </label>
        ) : lockedPrivate ? (
          <span className="intog">Private (replying to a private comment)</span>
        ) : null}
        {slackWould && (
          <label className="intog" title={`Also post it to #${slack!.channel} in Slack`}>
            <input type="checkbox" checked={slackOn} onChange={(e) => setSlackOn(e.target.checked)} />
            Slack
          </label>
        )}
        {clientName && !onVo && (
          // On behalf and its Source wrap as one (direct instruction: below
          // the others when a long name won't fit beside them).
          <span className="cf-behalf">
            <label className="intog">
            <input
              type="checkbox"
              checked={forClient}
              onChange={(e) => {
                setForClient(e.target.checked);
                // The client's words: public, so they see it was heard.
                if (e.target.checked) setInternal(false);
              }}
            />
            On behalf of {clientName}
          </label>
          {forClient && (
            <span className="vsel">
              <select aria-label="Where the client said it" value={source} onChange={(e) => setSource(e.target.value)}>
                <option value="">Source</option>
                {CLIENT_SOURCES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </span>
          )}
          </span>
        )}
        <div className="grow" />
        {/* Post, then Approve Concept or Approve (direct instruction, 4 Dec
            2026: Post first). */}
        <span className="cf-send">
          <button
            type="button"
            className="btn primary sm"
            disabled={!body.trim() || submitting}
            onClick={handleSubmit}
          >
            {submitting ? "Posting…" : submitLabel}
          </button>
          {onCancel && (
            <button type="button" className="btn sm" disabled={submitting} onClick={onCancel}>
              Cancel
            </button>
          )}
          {typeof beside === "function"
            ? beside(clientName && forClient ? { source: source || null } : null, () => {
                setInternal(true);
                setForClient(false);
                setSource("");
              })
            : beside}
          {/* The mic here where there's no row above the box: a reply, or
              a phone, which hides that row (.dictate-phone). */}
          {dictate.mic(tools !== undefined ? "dictate-phone" : "", "button")}
          {dictate.status}
        </span>
      </div>
      {error && <p className="autherr">{error}</p>}
    </div>
    </>
  );
}

// Staff-only, always shown (not just when private) — flips the comment's
// visibility on click. Clients never see this control: the enforcement
// trigger would just silently revert their attempt to public anyway
// (enforce_comment_visibility, supabase/seed.sql), so offering it would
// be confusing, not useful. A static "Private" label (unchanged from
// before) is still shown to a client viewer when a comment is private.
function VisibilityTag({
  visibility,
  isStaff,
  onToggle,
  fixed = false,
}: {
  visibility: "private" | "public";
  isStaff: boolean;
  onToggle: () => void;
  // On the VO's words: Private for good (phase152); and while its thread is
  // resolved, a label only (direct instruction: only Reopen is clickable).
  fixed?: boolean;
}) {
  const visClass = `vis-tag ${visibility === "private" ? "vis-private" : "vis-public"}`;
  if (!isStaff || fixed) {
    return visibility === "private" ? <span className={visClass}>Private</span> : null;
  }
  return (
    <button
      type="button"
      className={`${visClass} vistoggle`}
      title={`Click to make ${visibility === "private" ? "public" : "private"}`}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
    >
      {visibility === "private" ? "Private" : "Public"}
    </button>
  );
}

// "(No Fluff)" or "(Casa Carigar)" after a name: whose side it's from.
function FromName({ name }: { name: string | null }) {
  return name ? <span className="cmt-from"> ({name})</span> : null;
}

// Who a comment shows as: its author, or for one logged for the client
// (phase149) the client, "via" its author.
function shownAs(c: CommentRow, fromName: (c: CommentRow) => string | null) {
  const author = c.author?.name ?? c.guest_name ?? "Someone";
  return c.for_client
    ? { name: fromName(c) ?? "The client", after: <span className="cmt-from"> {viaText(author, c.client_source)}</span> }
    : { name: author, after: <FromName name={fromName(c)} /> };
}

// A comment's picture: its author's own photo; the client's logo for one
// from the client's side without a photo (direct instruction, 24 Dec 2026);
// else none, and initials.
function faceOf(c: CommentRow, clientLogoId: string | null): { id: string | null; logo: boolean } {
  const own = c.for_client ? null : (c.author?.avatar_asset_id ?? null);
  if (own) return { id: own, logo: false };
  return c.from === "client" && clientLogoId ? { id: clientLogoId, logo: true } : { id: null, logo: false };
}

function CommentCard({
  creativeId,
  thread,
  replies,
  isStaff,
  currentUserId,
  isHighlighted,
  onSelect,
  selectable = false,
  onReply,
  onToggleResolved,
  onClose,
  onToggleVisibility,
  onEdit,
  onDelete,
  canDelete,
  photos,
  clientLogoId,
  fromName,
  versionTag = null,
  clientName,
  team,
  slack = null,
  reactionsOf,
  onReact,
}: {
  // The project's team, for @mentions; empty for a client.
  team: TeamMember[];
  // The project's Slack, for a reply's tick (phase162).
  slack?: ComposerSlack | null;
  // Its post, for a reply's spoken words tidied for the team.
  creativeId: string;
  thread: CommentRow;
  replies: CommentRow[];
  isStaff: boolean;
  currentUserId: string | undefined;
  isHighlighted: boolean;
  onSelect: () => void;
  // Picked by a click: pinned, on words, or made on another version.
  selectable?: boolean;
  onReply: (
    body: string,
    visibility: "private" | "public",
    mentions: string[],
    client: { source: string | null } | null,
    sendToSlack: boolean,
  ) => Promise<unknown>;
  onToggleResolved: (resolve: boolean) => void;
  // Not being done (phase254): the team's only.
  onClose: (reason: string | null) => void;
  onToggleVisibility: (commentId: string, next: "private" | "public") => void;
  // Your own comment's new words (phase75).
  onEdit: (commentId: string, body: string, mentions?: string[]) => Promise<unknown>;
  // Asks first. Owners and the Primary Owner, anyone's (phase97), a
  // thread's replies going with it; anyone, their own (phase215).
  onDelete: (comment: CommentRow, replyCount: number) => void;
  canDelete: (comment: CommentRow) => boolean;
  photos: Record<string, string> | undefined;
  clientLogoId: string | null;
  // The agency's or the client's name, for after a comment's author.
  fromName: (c: CommentRow) => string | null;
  // Made on an earlier version: which (direct instruction), after the pill.
  versionTag?: VersionTag | null;
  // For the team, to log a reply the client gave outside Frank.
  clientName: string | null;
  // Each comment's and reply's thumbs, and pressing one (phase223).
  reactionsOf: (commentId: string) => CommentReactions;
  onReact: (commentId: string, kind: ReactionKind) => void;
}) {
  const [replying, setReplying] = useState(false);
  const [closing, setClosing] = useState(false);
  // More than one reply: the latest shown, the rest behind "N more
  // replies" (direct instruction, 17 Dec 2026).
  const [allReplies, setAllReplies] = useState(false);
  const hiddenReplies = allReplies ? 0 : Math.max(0, replies.length - 1);
  // Which of the thread's comments (it, or a reply) is being edited.
  const [editingId, setEditingId] = useState<string | null>(null);
  const who = shownAs(thread, fromName);
  const authorName = who.name;
  const face = faceOf(thread, clientLogoId);
  // comments_update_own (supabase/seed.sql) allows author_id = auth.uid()
  // or is_agency_staff — authorship, not role. A client resolving/
  // reopening a thread they started themselves succeeds at the database
  // layer (verified empirically); isStaff alone was stricter than that,
  // and stricter than the prototype, which only gates the Make
  // Public/Private toggle behind MODE==="client", not Resolve/Reopen.
  const canResolve = isStaff || thread.author_id === currentUserId;
  // Shown the moment it's posted, before the save is back (useCreateComment):
  // nothing to reply to or resolve yet.
  const pending = thread.id.startsWith("pending-");
  // On the VO's words: it and its replies stay Private (phase152).
  const onVoThread = isHighlightAnchor(thread.anchor) && thread.anchor.field === "voiceover";

  return (
    <div
      id={`cmt-${thread.id}`}
      className={`cmt${thread.resolved_at ? " resolved" : ""}${thread.closed ? " closed" : ""}${isHighlighted ? " act" : ""}${thread.visibility === "private" ? " internal" : ""}${pending ? " pending" : ""}`}
      onClick={thread.anchor || selectable ? onSelect : undefined}
      style={thread.anchor || selectable ? { cursor: "pointer" } : undefined}
    >
      {thread.deleted ? (
        // Deleted by its author, its replies kept (phase215).
        <div className="cmt-h">
          <i className="cmt-deleted">Comment deleted</i>
          <CommentWhen iso={thread.created_at} date={formatWhen(thread.created_at)} />
        </div>
      ) : (
        <div className="cmt-h">
          <PersonAvatar
            className="who"
            style={{ background: avatarColour(authorName) }}
            initials={initialsOf(authorName)}
            photoUrl={face.id ? photos?.[face.id] : null}
            hasPhoto={!!face.id}
            logo={face.logo}
          />
          <b>
            {authorName}
            {who.after}
          </b>
          <CommentWhen iso={thread.created_at} date={formatWhen(thread.created_at)} />
        </div>
      )}
      {thread.anchor && <AnchorBadge anchor={thread.anchor} />}
      {!thread.deleted && <CommentBody
        body={thread.body}
        editedAt={thread.edited_at}
        editing={editingId === thread.id}
        onEditingChange={(on) => setEditingId(on ? thread.id : null)}
        onSave={(body, mentions) => onEdit(thread.id, body, mentions)}
        mentions={thread.mentions}
        team={team}
      />}
      {/* Its thumbs, under its words at the left (phase223). */}
      {!thread.deleted && !pending && (
        <ReactionBar reactions={reactionsOf(thread.id)} onToggle={(kind) => onReact(thread.id, kind)} readOnly={!!thread.resolved_at} />
      )}

      {thread.closed && thread.resolved_at && (
        <ClosedReason reason={thread.closed_reason} />
      )}
      {/* Public or Private at the left, Reply first of the actions on the
          right (direct instruction). */}
      <div className="cmt-f">
        <VisibilityTag
          visibility={thread.visibility}
          isStaff={isStaff}
          fixed={onVoThread || !!thread.resolved_at || !!thread.deleted}
          onToggle={() =>
            onToggleVisibility(thread.id, thread.visibility === "private" ? "public" : "private")
          }
        />
        {versionTag && (
          <span
            className={versionTag.old ? "vtag vtag-old" : "vtag"}
            title={`Made on ${versionTag.named}${versionTag.old ? ", an earlier version" : ""}`}
          >
            {versionTag.label}
          </span>
        )}
        {thread.resolved_at && <SettledBy closed={thread.closed} by={thread.resolved_by_name} at={thread.resolved_at} />}
        {/* Resolved: Reopen alone, in ink, not faded with the rest
            (direct instruction). */}
        {!pending && thread.resolved_at && canResolve && (
          <div className="acts">
            <button type="button" className="reopen" onClick={() => onToggleResolved(false)}>
              Reopen
            </button>
          </div>
        )}
        {!pending && !thread.resolved_at && <div className="acts">
          <button
            type="button"
            onClick={() => {
              setClosing(false);
              setReplying(!replying);
            }}
          >
            Reply
          </button>
          {thread.author_id === currentUserId && editingId !== thread.id && (
            <EditCommentButton onClick={() => setEditingId(thread.id)} />
          )}
          {canResolve && (
            <button type="button" onClick={() => onToggleResolved(true)}>
              Done
            </button>
          )}
          {isStaff && (
            <button
              type="button"
              title="Not being done"
              aria-expanded={closing}
              onClick={() => {
                setReplying(false);
                setClosing(!closing);
              }}
            >
              Close
            </button>
          )}
          {!thread.deleted && canDelete(thread) && (
            <button
              type="button"
              aria-label="Delete comment"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(thread, replies.length);
              }}
            >
              Delete
            </button>
          )}
        </div>}
      </div>

      {closing && !thread.resolved_at && (
        <CloseCommentBox
          clientSees={thread.visibility === "public"}
          onCancel={() => setClosing(false)}
          onClose={(reason) => {
            setClosing(false);
            onClose(reason);
          }}
        />
      )}

      {replies.length > 0 && (
        <div className="replies">
          {replies.length > 1 && (
            <button
              type="button"
              className="more-replies"
              aria-expanded={allReplies}
              onClick={(e) => {
                e.stopPropagation();
                setAllReplies(!allReplies);
              }}
            >
              {allReplies ? "Hide earlier replies" : `${hiddenReplies} more ${hiddenReplies === 1 ? "reply" : "replies"}`}
            </button>
          )}
          {replies.slice(hiddenReplies).map((r) => {
            const replyWho = shownAs(r, fromName);
            const replyAuthor = replyWho.name;
            const replyFace = faceOf(r, clientLogoId);
            return (
              <div className="reply" key={r.id}>
                {/* Laid out as a comment (direct instruction, 16 Dec 2026):
                    its name, then its words under the picture's left, its
                    pill at the left of its foot. */}
                <div className="reply-h">
                  <PersonAvatar
                    className="who"
                    style={{ background: avatarColour(replyAuthor) }}
                    initials={initialsOf(replyAuthor)}
                    photoUrl={replyFace.id ? photos?.[replyFace.id] : null}
                    hasPhoto={!!replyFace.id}
                    logo={replyFace.logo}
                  />
                  <b>
                    {replyAuthor}
                    {replyWho.after}
                  </b>
                  <CommentWhen iso={r.created_at} date={formatWhen(r.created_at)} />
                </div>
                <CommentBody
                  body={r.body}
                  editedAt={r.edited_at}
                  editing={editingId === r.id}
                  onEditingChange={(on) => setEditingId(on ? r.id : null)}
                  onSave={(body, mentions) => onEdit(r.id, body, mentions)}
                  mentions={r.mentions}
                  team={team}
                />
                {!r.id.startsWith("pending-") && (
                  <ReactionBar reactions={reactionsOf(r.id)} onToggle={(kind) => onReact(r.id, kind)} readOnly={!!thread.resolved_at} />
                )}
                <div className="reply-f">
                  <VisibilityTag
                    visibility={r.visibility}
                    fixed={onVoThread || !!thread.resolved_at}
                    isStaff={isStaff}
                    onToggle={() =>
                      onToggleVisibility(r.id, r.visibility === "private" ? "public" : "private")
                    }
                  />
                  {/* At the right, as the comment's own (direct
                      instruction); none while the thread is resolved:
                      Reopen brings them back. */}
                  {!thread.resolved_at && !r.id.startsWith("pending-") && (r.author_id === currentUserId || canDelete(r)) && (
                    <div className="reply-acts">
                      {r.author_id === currentUserId && editingId !== r.id && (
                        <EditCommentButton onClick={() => setEditingId(r.id)} />
                      )}
                      {canDelete(r) && (
                        <button
                          type="button"
                          aria-label="Delete reply"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDelete(r, 0);
                          }}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {replying && (
        <div className="replybox on enter">
          <Composer
            placeholder={`Reply to ${authorName}…`}
            showInternalToggle={isStaff}
            lockedPrivate={thread.visibility === "private" || undefined}
            submitLabel="Reply"
            onCancel={() => setReplying(false)}
            tidyFor={isStaff ? creativeId : undefined}
            autoFocus
            team={team}
            clientName={isStaff ? clientName : null}
            slack={slack}
            onSubmit={async (body, visibility, _at, mentions, client, sendToSlack) => {
              await onReply(body, visibility, mentions, client, sendToSlack);
              setReplying(false);
            }}
          />
        </div>
      )}
    </div>
  );
}

export function CommentsPanel({
  creativeId,
  highlightedCommentId = null,
  onHighlight,
  toolMode,
  onToolModeChange,
  canAnnotate,
  videoMoment = null,
  videoSlide = null,
  creativeVersionId = null,
  copyVersionId = null,
  voiceoverVersionId = null,
  slideTextVersionId = null,
  draft = null,
  onClearDraft,
  compose = false,
  hideable = false,
  onHide,
  commentingAs,
}: {
  // On a review link, signed in: whose name the comment goes under, said
  // over the box (direct instruction, 14 Dec 2026).
  commentingAs?: string | null;
  creativeId: string;
  // On a computer: a button in the header folds the comments away
  // (CommentsToggle).
  hideable?: boolean;
  // In place of the remembered choice (Fullscreen's own).
  onHide?: () => void;
  // From the table's Add Feedback: straight into the comment box.
  compose?: boolean;
  // A pin, area or words placed on the post, to be commented on here.
  draft?: CommentDraft | null;
  onClearDraft?: () => void;
  // A video paused at this moment (phase34); new comments attach to it, and
  // to the version being watched.
  videoMoment?: number | null;
  // The carousel slide that video is, so the comment stays on it.
  videoSlide?: number | null;
  creativeVersionId?: string | null;
  // The copy version showing, to tell a comment made on another one.
  copyVersionId?: string | null;
  // The VO and Text on Image versions showing on the placeholder (phase161),
  // the team's only; none while they aren't shown.
  voiceoverVersionId?: string | null;
  slideTextVersionId?: string | null;
  highlightedCommentId?: string | null;
  onHighlight?: (commentId: string | null) => void;
  // Pin/Region live here (above the composer) rather than the page's own
  // toolbar, but the annotation state itself is still owned by the page —
  // AnnotationLayer (over the artwork) and the highlight-on-select
  // behaviour both need the same toolMode/highlightedCommentId the page
  // already threads through.
  toolMode: ToolMode;
  onToolModeChange: (mode: ToolMode) => void;
  canAnnotate: boolean;
}) {
  const { data: creative } = useCreative(creativeId);
  const { data: agency } = useMyAgency();
  const approve = useApproveConcept();
  const approvePost = useApprovePost();
  const clientName = creative?.projects?.clients?.name ?? null;
  const fromName = (c: CommentRow) => (c.from === "agency" ? (agency?.name ?? null) : clientName);
  // The version a comment was made on, after its Public or Private pill,
  // always (direct instruction): "V2", of what it's about: the copy's for
  // words picked out of the copy, otherwise the artwork's, else the copy's.
  // Red when earlier than the newest.
  const { data: creativeVersions } = useCreativeVersions(creativeId);
  const { data: copyVersions } = useCopyVersions(creativeId);
  // The VO's and Text on Image's (phase161): the team's only, as their
  // versions are, so none for a client.
  const { data: prodVersions } = useProductionVersions(creativeId);
  const versionTagOf = (c: CommentRow): VersionTag | null => {
    const art = c.creative_version_id ? creativeVersions?.find((v) => v.id === c.creative_version_id) : undefined;
    const copy = c.copy_version_id ? copyVersions?.find((v) => v.id === c.copy_version_id) : undefined;
    const vo = c.voiceover_version_id ? prodVersions?.voiceover.find((v) => v.id === c.voiceover_version_id) : undefined;
    const toi = c.slide_text_version_id ? prodVersions?.slide_text.find((v) => v.id === c.slide_text_version_id) : undefined;
    const field = isHighlightAnchor(c.anchor) ? c.anchor.field : null;
    const onCopy = !!field && field in COPY_FIELD_LABELS;
    // Named for what it is, short (direct instruction): CR (Creative), CO
    // (Copy), TOI (Text on Image), VO; the tooltip names them in full.
    const ofProd = (name: string, v: ProductionVersion, all: ProductionVersion[]) => ({ name, no: v.versionNo, old: v.id !== all[0]?.id });
    const ofRow = (name: string, v: { id: string; version_no: number }, all: { id: string }[]) => ({ name, no: v.version_no, old: v.id !== all[0]?.id });
    // Of what it's about: the words picked out (copy, VO, Text on Image),
    // otherwise the artwork, else the copy.
    const pick =
      field === "voiceover" && vo && prodVersions
        ? ofProd("VO", vo, prodVersions.voiceover)
        : field === "slide_text" && toi && prodVersions
          ? ofProd("TOI", toi, prodVersions.slide_text)
          : onCopy && copy && copyVersions
            ? ofRow("CO", copy, copyVersions)
            : art && creativeVersions
              ? ofRow("CR", art, creativeVersions)
              : copy && copyVersions
                ? ofRow("CO", copy, copyVersions)
                : null;
    if (!pick) return null;
    // Every version it was made on, in its tooltip (direct instruction:
    // all of them, without taking more room).
    const named = [
      art && `Creative V${art.version_no}`,
      copy && `Copy V${copy.version_no}`,
      toi && `Text on Image V${toi.versionNo}`,
      vo && `VO V${vo.versionNo}`,
    ]
      .filter(Boolean)
      .join(", ")
      .replace(/, ([^,]*)$/, " and $1");
    return { label: `${pick.name} V${pick.no}`, old: pick.old, named };
  };
  // Made on a version other than the one showing, newest included: picking
  // it brings that version up.
  const elsewhere = (c: CommentRow) =>
    (!!c.creative_version_id && !!creativeVersionId && c.creative_version_id !== creativeVersionId) ||
    (!!c.copy_version_id && !!copyVersionId && c.copy_version_id !== copyVersionId) ||
    (!!c.voiceover_version_id && !!voiceoverVersionId && c.voiceover_version_id !== voiceoverVersionId) ||
    (!!c.slide_text_version_id && !!slideTextVersionId && c.slide_text_version_id !== slideTextVersionId);
  const { data: currentUser } = useCurrentUser();
  const { data: myProfile } = useMyProfile();
  // The comments' thumbs, kept live (phase223).
  const { data: reactions } = useCommentReactions(creativeId, currentUser?.id);
  useLiveCommentReactions(creativeId);
  const react = useToggleCommentReaction(creativeId, currentUser?.id, myProfile?.name ?? "You");
  const { data: membership } = useMyMembership(creative?.agency_id);
  const { data: comments, isLoading, isError } = useComments(creativeId);
  const { data: clientRow } = useClientDetail(creative?.projects?.client_id ?? "");
  const clientLogoId = clientRow?.logo_asset_id ?? null;
  const { data: photos } = useAvatarUrls([...(comments ?? []).map((c) => c.author?.avatar_asset_id), clientLogoId]);
  const createComment = useCreateComment(creativeId);
  const toggleResolved = useToggleCommentResolved(creativeId);
  const editComment = useEditComment(creativeId);
  const toggleVisibility = useToggleCommentVisibility(creativeId);
  const deleteComment = useDeleteComment(creativeId);
  // The comment asked to delete, and how many replies it has.
  const [deleting, setDeleting] = useState<{ comment: CommentRow; replies: number } | null>(null);

  const [filter, setFilter] = useState<Filter>("all");
  const list = useOpenAtNewest(creativeId, !!comments);
  // Its edges fade where there's more to scroll to (direct instruction, 16
  // Dec 2026).
  useScrollFade(list);
  // Pin or Area picked: on a phone, the post comes into view to place it on.
  const pickTool = (mode: ToolMode) => {
    onToolModeChange(mode);
    if (mode) scrollToPost();
  };

  const pickedFromList = useRef<string | null>(null);
  useEffect(() => {
    if (!highlightedCommentId) return;
    // Picked from the list itself: the artwork's brought into view instead.
    if (pickedFromList.current === highlightedCommentId) {
      pickedFromList.current = null;
      return;
    }
    // On a phone the page scrolls, and the comment comes to its middle,
    // clear of the bar along the foot (direct instruction, 7 Dec 2026:
    // a notification opens at its comment).
    const phone = window.matchMedia(PHONE_QUERY).matches;
    document
      .getElementById(`cmt-${highlightedCommentId}`)
      ?.scrollIntoView({ behavior: "smooth", block: phone ? "center" : "nearest" });
  }, [highlightedCommentId]);

  const isStaff = membership ? membership.client_id === null : false;
  // Whether a client's own people may approve (phase171): the client's
  // Preferences, read only for them.
  const { data: clientPrefs } = useClientPreferences(membership && !isStaff ? creative?.projects?.client_id : null);
  // The project's Slack channel, for the team's tick (phase162): only while
  // the workspace is connected and the project has a channel.
  const { data: slackConnection } = useSlackConnection(isStaff ? creative?.agency_id : undefined);
  const { data: projectSlack } = useProjectSlack(isStaff && slackConnection ? creative?.project_id : undefined);
  const slack: ComposerSlack | null =
    isStaff && slackConnection && projectSlack
      ? {
          channel: projectSlack.channel_name,
          teamComments: projectSlack.team_comments,
          includePrivate: projectSlack.include_private,
          clientActivity: projectSlack.client_activity,
        }
      : null;
  // Who can be @mentioned (phase138): the project's team, offered to the
  // team only, not including yourself (the database drops that anyway).
  const { data: teamData } = useProjectTeam(creative?.project_id ?? "", isStaff);
  // Their approval right on the project (phase232): no Approve without it.
  const { data: iApprove } = useICanApprove(creative?.project_id);
  const team = useMemo(
    () => (isStaff ? (teamData ?? []).filter((t) => t.user_id !== currentUser?.id) : []),
    [isStaff, teamData, currentUser?.id],
  );
  // Owners and the Primary Owner delete any comment (phase97), a thread's
  // replies with it; anyone deletes their own (phase215), that alone.
  const isOwner = isStaff && (membership?.role === "owner" || membership?.role === "primary_owner");
  const canDelete = (c: CommentRow) => isOwner || (!!currentUser?.id && c.author_id === currentUser.id);

  // Threads whose comment its author deleted, with replies still under it.
  const orphanParents = useMemo(() => {
    const all = comments ?? [];
    const tops = new Set(all.filter((c) => c.parent_id === null).map((c) => c.id));
    return [...new Set(all.map((c) => c.parent_id).filter((id): id is string => !!id && !tops.has(id)))].sort();
  }, [comments]);
  const { data: deletedHeads } = useDeletedThreadHeads(creativeId, orphanParents);

  const { threads, repliesByParent, openCount } = useMemo(() => {
    const all = comments ?? [];
    const topLevel = [...all.filter((c) => c.parent_id === null), ...(deletedHeads ?? []).filter((d) => orphanParents.includes(d.id))].sort(
      (a, b) => a.created_at.localeCompare(b.created_at),
    );
    const repliesByParent = new Map<string, CommentRow[]>();
    for (const c of all) {
      if (c.parent_id) {
        const list = repliesByParent.get(c.parent_id) ?? [];
        list.push(c);
        repliesByParent.set(c.parent_id, list);
      }
    }
    const openCount = topLevel.filter((t) => !t.resolved_at).length;
    return { threads: topLevel, repliesByParent, openCount };
  }, [comments, deletedHeads, orphanParents]);

  const filtered = threads.filter((thread) => {
    const replies = repliesByParent.get(thread.id) ?? [];
    switch (filter) {
      case "unresolved":
        return !thread.resolved_at;
      case "resolved":
        return !!thread.resolved_at && !thread.closed;
      case "closed":
        return thread.closed;
      case "mine":
        return (
          thread.author_id === currentUser?.id ||
          replies.some((r) => r.author_id === currentUser?.id)
        );
      case "internal":
        return thread.visibility === "private";
      default:
        return true;
    }
  });

  return (
    <aside className="cmts">
      <div className="cmts-h">
        <b>Comments</b>
        <span className="n">{openCount} open</span>
        {/* Which comments show, a dropdown as Creative and Copy's (direct
            instruction: cleaner than a row of pills). Private is the
            team's: a client never sees a private comment. */}
        <span className="vsel cfilter">
          <select id="cFilter" aria-label="Show comments" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
            {FILTERS.filter((f) => isStaff || f.key !== "internal").map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
        </span>
        {hideable && <HideCommentsButton onHide={onHide} />}
      </div>

      <div className="cmts-b" ref={list}>
        {isError && (
          <div className="empty">
            <b>Couldn&rsquo;t load comments</b>
          </div>
        )}
        {!isError && !isLoading && filtered.length === 0 && (
          <div className="empty">
            <b>No comments</b>
            <span>
              {filter === "all"
                ? "Be the first to leave one."
                : "Nothing matches this filter."}
            </span>
          </div>
        )}
        {filtered.map((thread) => (
          <CommentCard
            key={thread.id}
            creativeId={creativeId}
            thread={thread}
            replies={repliesByParent.get(thread.id) ?? []}
            isStaff={isStaff}
            currentUserId={currentUser?.id}
            reactionsOf={(id) => reactions?.get(id) ?? NO_REACTIONS}
            onReact={(commentId, kind) => react.mutate({ commentId, kind })}
            isHighlighted={highlightedCommentId === thread.id}
            photos={photos}
            clientLogoId={clientLogoId}
            fromName={fromName}
            versionTag={versionTagOf(thread)}
            selectable={!!versionTagOf(thread)?.old || elsewhere(thread)}
            clientName={clientName}
            team={team}
            onSelect={() => {
              // A pin or area picked from the list (direct instruction, 8
              // Dec 2026: one click): on a phone, the artwork comes into
              // view, not the comment already in front of them.
              const onArt = isPinAnchor(thread.anchor) || isRegionAnchor(thread.anchor);
              if (onArt) pickedFromList.current = thread.id;
              onHighlight?.(thread.id);
              if (onArt) requestAnimationFrame(() => scrollToPost());
            }}
            slack={slack}
            onReply={(body, visibility, mentions, client, sendToSlack) =>
              createComment.mutateAsync({
                body,
                parentId: thread.id,
                visibility,
                mentions,
                forClient: !!client,
                clientSource: client?.source ?? null,
                sendToSlack,
              })
            }
            onToggleResolved={(resolve) =>
              toggleResolved.mutate({ commentId: thread.id, resolve, by: myProfile?.name ?? null })
            }
            onClose={(reason) =>
              toggleResolved.mutate({ commentId: thread.id, resolve: true, by: myProfile?.name ?? null, close: { reason } })
            }
            onToggleVisibility={(commentId, visibility) =>
              toggleVisibility.mutate({ commentId, visibility })
            }
            onEdit={(commentId, body, mentions) => editComment.mutateAsync({ commentId, body, mentions })}
            onDelete={(comment, replies) => setDeleting({ comment, replies })}
            canDelete={canDelete}
          />
        ))}
      </div>

      {commentingAs && (
        <p className="cmt-as">
          Commenting as <b>{commentingAs}</b>
        </p>
      )}
      <Composer
        placeholder="Add a comment…"
        asked={compose}
        tools={
          <>
            <button
              type="button"
              className="tool"
              aria-pressed={toolMode === "pin"}
              disabled={!canAnnotate}
              title="Pin comment"
              aria-label="Pin comment"
              onClick={() => pickTool(toolMode === "pin" ? null : "pin")}
            >
              <svg viewBox="0 0 24 24">
                <path d="M12 21s7-6.5 7-11a7 7 0 1 0-14 0c0 4.5 7 11 7 11z" />
                <circle cx="12" cy="10" r="2.4" />
              </svg>
              Pin
            </button>
            <button
              type="button"
              className="tool"
              aria-pressed={toolMode === "region"}
              disabled={!canAnnotate}
              title="Area comment"
              aria-label="Area comment"
              onClick={() => pickTool(toolMode === "region" ? null : "region")}
            >
              <svg viewBox="0 0 24 24">
                <rect x="3.5" y="3.5" width="17" height="17" rx="2" strokeDasharray="4 3" />
              </svg>
              Area
            </button>
          </>
        }
        notices={
          <>
            {approve.error && <p className="autherr">{errorMessage(approve.error, "Couldn't approve the concept")}</p>}
            {approvePost.error && <p className="autherr">{errorMessage(approvePost.error, "Couldn't approve the post")}</p>}
          </>
        }
        tidyFor={isStaff ? creativeId : undefined}
        showInternalToggle={isStaff}
        moment={videoMoment}
        team={team}
        draft={draft}
        onClearDraft={onClearDraft}
        clientName={isStaff ? clientName : null}
        slack={slack}
        beside={
          // Approve Concept (phase115, direct instruction): while the post
          // is in Concept with one written, for the client or the team.
          creative && iApprove && canApproveConcept(creative) ? (
            <button
              type="button"
              className="btn sm approve-concept"
              disabled={approve.isPending}
              onClick={() => approve.mutate(creativeId)}
            >
              {approve.isPending ? "Approving…" : "Approve Concept"}
            </button>
          ) : // Approve (phase170, direct instruction): at Client, for the
          // client or the team. It moves the post to Approved.
          // With On behalf of the client ticked, approved for them
          // (phase222, direct instruction, 16 Dec 2026): its comment the
          // client's, "via" whoever pressed it.
          creative && membership && iApprove && canApprovePost(creative, { isStaff, clientCanApprove: clientPrefs?.client_can_approve }) ? (
            (client: { source: string | null } | null, done: () => void) => (
              <button
                type="button"
                className="btn sm approve-concept"
                disabled={approvePost.isPending}
                title={client && clientName ? `Approve on behalf of ${clientName}` : undefined}
                onClick={() => approvePost.mutate({ creativeId, client }, { onSuccess: () => client && done() })}
              >
                {approvePost.isPending ? "Approving…" : "Approve"}
              </button>
            )
          ) : null
        }
        onSubmit={async (body, visibility, at, mentions, client, sendToSlack) => {
          const forClient = { forClient: !!client, clientSource: client?.source ?? null, sendToSlack };
          if (draft) {
            await createComment.mutateAsync({
              body,
              parentId: null,
              visibility,
              mentions,
              ...forClient,
              voiceoverVersionId,
              slideTextVersionId,
              ...draft,
            });
            onClearDraft?.();
            return;
          }
          await createComment.mutateAsync({
            body,
            parentId: null,
            visibility,
            mentions,
            ...forClient,
            // The artwork and copy versions showing (direct instruction),
            // so a plain comment says what it was made on too.
            creativeVersionId,
            copyVersionId,
            voiceoverVersionId,
            slideTextVersionId,
            ...(at != null
              ? {
                  anchor: {
                    type: "time" as const,
                    t: Math.round(at * 100) / 100,
                    ...(videoSlide !== null ? { slide: videoSlide } : {}),
                  },
                }
              : {}),
          });
        }}
      />

      {deleting && (
        <ConfirmDialog
          title={deleting.comment.parent_id ? "Delete Reply?" : "Delete Comment?"}
          message={
            isOwner
              ? `${deleting.comment.parent_id ? "this reply" : "this comment"} from ${deleting.comment.author?.name ?? deleting.comment.guest_name ?? "someone"}${
                  deleting.replies > 0 ? ` and its ${deleting.replies === 1 ? "reply" : `${deleting.replies} replies`}` : ""
                } will be gone for everyone, here and on any review link. It can't be undone.`
              : `Your ${deleting.comment.parent_id ? "reply" : "comment"} will be gone for everyone, here and on any review link${
                  deleting.replies > 0 ? `. ${deleting.replies === 1 ? "Its reply stays" : "Its replies stay"}, under "Comment deleted"` : ""
                }. It can't be undone.`
          }
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={deleteComment.isPending}
          error={deleteComment.error}
          errorFallback="Couldn't delete it"
          onConfirm={() =>
            deleteComment.mutate({ commentId: deleting.comment.id, withReplies: isOwner }, {
              onSuccess: () => {
                if (highlightedCommentId === deleting.comment.id) onHighlight?.(null);
                setDeleting(null);
              },
            })
          }
          onClose={() => {
            deleteComment.reset();
            setDeleting(null);
          }}
        />
      )}
    </aside>
  );
}

// On a phone, the post's artwork brought into view from its top, under the
// top bar (scroll-margin-top), to place a pin or area on (direct
// instruction, 7 Dec 2026); a Reel is taller than the screen.
export function scrollToPost() {
  if (!window.matchMedia(PHONE_QUERY).matches) return;
  const media = [...document.querySelectorAll<HTMLElement>(".ig-media")].find((m) => m.offsetParent !== null);
  if (!media) return;
  // The box floated over the post (QuickComment) goes back to its place
  // first, so it doesn't cover what's being pinned.
  closeQuickComment();
  media.scrollIntoView({ behavior: "smooth", block: "start" });
}
