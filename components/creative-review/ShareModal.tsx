"use client";

import { useMemo, useRef, useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { useCreatives, type CreativeListRow } from "@/hooks/use-creatives";
import { isHiddenPost, useHiddenStatusIds } from "@/hooks/use-stage-statuses";
import {
  useCreateSharedLink,
  type SharedLinkScope,
} from "@/hooks/use-create-shared-link";
import { resolveShareEligibility } from "@/lib/shared-link-eligibility";
import { useProject } from "@/hooks/use-project";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { errorMessage } from "@/lib/errors";
import { reviewLinkPath } from "@/lib/review-link";
import { awaitingRework } from "@/lib/awaiting-rework";
import { useLatestFeedbackByCreative } from "@/hooks/use-latest-feedback-by-creative";
import { useLatestVersionAt } from "@/hooks/use-latest-version-at";
import { FeedTileArt, EmptyTileArt } from "@/components/creative-review/FeedTileArt";
import { FeedCaptionPopover } from "@/components/creative-review/FeedCaptionPopover";
import { MessagePreview } from "@/components/creative-review/MessagePreview";
import { isIdea, STAGE, stageLabel } from "@/lib/stage-labels";
import { itemWord } from "@/lib/item-word";
import { formatsLabel, postFormats } from "@/lib/formats";
import { reviewMessage, type ReviewMessageKind } from "@/lib/review-message";
import { goLiveDay } from "@/lib/post-live";

const GRID_SLOTS = 9;

// Only the two scopes this modal itself ever sets — "pending"/"all" are
// still real, valid SharedLinkScope values (existing shared_links rows can
// carry either, and create_shared_link still accepts them), just not
// choices offered here any more.
// Named for the project's pieces (direct instruction, 19 Dec 2026: a web
// page or an email isn't a post): posts in a planner, assets in a Project.
function scopeOptions(word: ReturnType<typeof itemWord>): { value: SharedLinkScope; title: string; hint: string }[] {
  return [
    { value: "one", title: `Current ${word.one}`, hint: `Only this ${word.lower}` },
    { value: "pick", title: `Multiple ${word.many}`, hint: `Choose which ${word.manyLower} to include` },
  ];
}

// Same tile look as FeedPreviewGrid (creative-review), per direct
// instruction — reuses the identical FeedTileArt card (real artwork, or a
// plain "No Creative" label when a post exists with nothing uploaded)
// rather than this modal's own previous, visually different gradient tile
// (hover-only title, no date, per-format aspect ratio). Fixed 3:4 for
// every tile now, matching Feed Preview exactly, not the creative's own
// format — a deliberate loss of the per-format-accurate shape in exchange
// for looking like the same grid.
const COPY_OPTIONS: { kind: ReviewMessageKind; label: string }[] = [
  // Every post named, for a link to several (direct instruction, 14 Dec
  // 2026); only shown then.
  { kind: "list", label: "Link + Post List" },
  // The fullest first (direct instruction, 25 Nov 2026).
  { kind: "request", label: "Link + Request" },
  { kind: "instructions", label: "Link + Instructions" },
  { kind: "link", label: "Link Only" },
];
const COPIED_NOTE: Record<ReviewMessageKind, string> = {
  link: "Link",
  instructions: "Link and instructions",
  request: "Link and request",
  list: "Link and post list",
};

function PieceTile({
  creative,
  gridIds,
  selected,
  selectable,
  onToggle,
  onHoverEnter,
  onHoverLeave,
}: {
  creative: CreativeListRow;
  // Every tile's id, so the tiles share one artwork read (FeedTileArt).
  gridIds: string[];
  selected: boolean;
  // False under scope "one" — the grid still shows every piece so the
  // current one's selection reads in context, but only "Multiple Posts"
  // lets you click a different tile. Any status can be picked (phase150).
  selectable: boolean;
  onToggle: () => void;
  onHoverEnter: (creative: CreativeListRow, target: HTMLElement) => void;
  onHoverLeave: () => void;
}) {
  const timeLabel = creative.scheduled_at
    ? new Date(creative.scheduled_at).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      })
    : "—";
  return (
    <button
      type="button"
      className={`pktile${selected ? " selected" : ""}${!selectable ? " locked" : ""}${creative.published_at ? "" : " not-live"}`}
      aria-pressed={selected}
      onClick={selectable ? onToggle : undefined}
      onMouseEnter={(e) => onHoverEnter(creative, e.currentTarget)}
      onMouseLeave={onHoverLeave}
    >
      <FeedTileArt creative={creative} gridIds={gridIds} timeLabel={timeLabel} />
      <span className="pktile-check">
        <svg viewBox="0 0 24 24">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </span>
    </button>
  );
}

export function ShareModal({
  projectId,
  currentCreativeId,
  brandName,
  currentName,
  onClose,
}: {
  projectId: string;
  currentCreativeId: string;
  brandName: string;
  // The post it was opened from, for the title.
  currentName: string;
  onClose: () => void;
}) {
  const [scope, setScope] = useState<SharedLinkScope>("one");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [expiresInDays, setExpiresInDays] = useState(14);
  const [passcodeOn, setPasscodeOn] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [canApprove, setCanApprove] = useState(true);
  // What a new link starts with, from the client's Preferences (phase70),
  // set once they've loaded; then the window's own choices are kept.
  const projectQuery = useProject(projectId);
  const project = projectQuery.data;
  // A Project's pieces aren't social posts: named as its assets, and picked
  // from a list, not an Instagram grid (direct instruction, 19 Dec 2026).
  const word = itemWord(project?.delivery);
  const social = project?.delivery !== "continuous";
  const { data: prefs } = useClientPreferences(project?.client_id);
  const [seeded, setSeeded] = useState(false);
  if (!seeded && prefs) {
    setSeeded(true);
    setExpiresInDays(prefs.link_expires_days);
    setPasscodeOn(prefs.link_passcode);
    setCanApprove(prefs.client_can_approve && prefs.link_can_approve);
  }
  // A client that can't approve at all: no link lets them.
  const approveLocked = !!prefs && !prefs.client_can_approve;
  // The link made, with what its message names it and whether it lets them approve.
  const [link, setLink] = useState<{ url: string; postName: string; others: boolean; canApprove: boolean; postNames: string[] } | null>(null);
  // Copied to the clipboard (direct instruction: say so, and grey the button).
  const [copied, setCopied] = useState<{ kind: ReviewMessageKind; ok: boolean } | null>(null);
  // The copy button under the pointer or focus, and where it is: its full
  // message shows beside it (direct instruction).
  const [previewing, setPreviewing] = useState<{ kind: ReviewMessageKind; rect: DOMRect } | null>(null);

  const { data: allCreatives } = useCreatives(projectId);
  // Nor a post on a status that hides it (phase143), nor a cancelled one.
  const { data: hiddenStatuses } = useHiddenStatusIds();
  // Deleted (archived_at) posts are never shareable — useCreatives now
  // returns them too, for the project page's own Active/Archived toggle.
  // Nor are Ideas (direct instruction): the link never carries one (phase106).
  // Newest first, as the Review page's Feed Preview and Instagram's grid
  // read (direct instruction: it was the planner's order, oldest first).
  const creatives = useMemo(() => {
    const when = (c: CreativeListRow) => {
      const day = goLiveDay(c);
      const at = c.scheduled_at ?? (day ? `${day}T00:00:00` : null);
      return at ? new Date(at).getTime() : Infinity;
    };
    return (allCreatives ?? [])
      .filter((c) => !c.archived_at && !isIdea(c) && !isHiddenPost(c, hiddenStatuses) && c.stage !== STAGE.cancelled)
      .map((c, i) => ({ c, i, t: when(c) }))
      .sort((a, b) => (a.t === b.t ? a.i - b.i : b.t - a.t))
      .map(({ c }) => c);
  }, [allCreatives, hiddenStatuses]);
  const creativeIds = useMemo(() => creatives.map((c) => c.id), [creatives]);
  const createLink = useCreateSharedLink();

  // Same hover-preview pattern as ProjectCalendarTable's own creative rows
  // (and FeedPreviewGrid's identical copy of it) — a short delay before
  // showing and before hiding, the latter cancelled/extended by the
  // popover's own onMouseEnter/onMouseLeave so the pointer has time to
  // cross from the tile onto it.
  const [hover, setHover] = useState<{ creative: CreativeListRow; rect: DOMRect } | null>(
    null,
  );
  const hoverTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  function handleHoverEnter(creative: CreativeListRow, target: HTMLElement) {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    const rect = target.getBoundingClientRect();
    hoverTimeout.current = setTimeout(() => setHover({ creative, rect }), 200);
  }
  function scheduleHoverHide() {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
    hoverTimeout.current = setTimeout(() => setHover(null), 200);
  }
  function cancelHoverHide() {
    if (hoverTimeout.current) clearTimeout(hoverTimeout.current);
  }

  // What the grid actually shows as checked — "one" always reads as just
  // the current piece, regardless of whatever "pick" selection is sitting
  // in state from a previous toggle back and forth.
  const selectedIds = scope === "one" ? new Set([currentCreativeId]) : picked;

  function toggleScope(value: SharedLinkScope) {
    setScope(value);
    // Switching into "Multiple Posts" starts from the piece already being
    // viewed rather than an empty grid — "allowed to select more" implies
    // adding to what's already selected, not starting over.
    if (value === "pick" && picked.size === 0) {
      setPicked(new Set([currentCreativeId]));
    }
  }

  function togglePiece(id: string) {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // Client-side preview of shared_link_allowed_creative_ids — not
  // enforcement (the database is the real gate), just telling staff what
  // the link will show and what the client can only read (phase150: any
  // status shows; the client has their say in Client Review).
  // The Client Review posts a link would leave out of Also waiting for
  // your review: the client's feedback still to be worked on, worked out
  // as the link does (lib/awaiting-rework.ts), so the count below matches
  // what the client sees.
  const inReviewIds = useMemo(() => creatives.filter((c) => c.stage === STAGE.review).map((c) => c.id), [creatives]);
  const { data: clientFeedback } = useLatestFeedbackByCreative(inReviewIds);
  const { data: versionAt } = useLatestVersionAt(inReviewIds);
  const heldIds = useMemo(
    () => new Set(inReviewIds.filter((id) => awaitingRework(clientFeedback?.[id]?.all[0]?.createdAt, versionAt?.[id]))),
    [inReviewIds, clientFeedback, versionAt],
  );
  const eligibility = useMemo(
    () =>
      resolveShareEligibility(creatives, scope, {
        currentCreativeId,
        pickedIds: Array.from(picked),
        heldIds,
      }),
    [creatives, scope, currentCreativeId, picked, heldIds],
  );
  const eligibilityNote = useMemo(() => {
    const { candidateCount, readOnlyCount, alsoInClientReview } = eligibility;
    // Every link also carries the project's Client Review posts (phase69),
    // less those held back with feedback still to be worked on.
    const also =
      alsoInClientReview > 0
        ? ` It also shows the project's ${alsoInClientReview === 1 ? `other ${word.lower}` : `${alsoInClientReview} other ${word.manyLower}`} waiting for the client's review, as every link does.`
        : "";
    // "pick" with nothing checked yet already has its own cue (the "0
    // selected" hint and the disabled Create link button).
    if (scope === "pick" && candidateCount === 0) return null;
    if (scope === "pending" && candidateCount === 0) {
      return { tone: "warn" as const, text: "Nothing is in Client Review yet, so this link will show nothing for now." };
    }
    if (readOnlyCount > 0) {
      return {
        tone: "info" as const,
        text: `${
          candidateCount === 1
            ? `This ${word.lower} isn't in Client Review, so the client can read it but not comment until it is.`
            : readOnlyCount === candidateCount
              ? `None of these ${word.manyLower} is in Client Review, so the client can read them but not comment until they are.`
              : `${readOnlyCount} of ${candidateCount} aren't in Client Review, so the client can read them but not comment until they are.`
        }${also}`,
      };
    }
    if (also) return { tone: "info" as const, text: also.trim() };
    return null;
  }, [eligibility, scope, word]);

  async function handleCreate() {
    const token = await createLink.mutateAsync({
      projectId,
      scope,
      creativeId: scope === "one" ? currentCreativeId : null,
      pickedCreatives: scope === "pick" ? Array.from(picked) : null,
      expiresInDays,
      passcode: passcodeOn ? passcode : null,
      canApprove: canApprove && !approveLocked,
    });
    // Named for whose and what it is (lib/review-link.ts): the client, then
    // the post, or the project when it's for several.
    const onePick = scope === "pick" && picked.size === 1 ? allCreatives?.find((c) => picked.has(c.id))?.name : null;
    // The project's name, fetched now if it isn't here yet (found in a
    // test: a link for several posts went out without it, its address
    // missing the project).
    const projectName = project?.name ?? (scope === "one" || onePick ? null : (await projectQuery.refetch()).data?.name);
    const title = scope === "one" ? currentName : (onePick ?? projectName);
    // The message names a post either way (direct instruction): this one
    // when it's in the link, else the first picked, in the project's order.
    const firstPicked = scope === "pick" && !picked.has(currentCreativeId) ? allCreatives?.find((c) => picked.has(c.id))?.name : null;
    setLink({
      url: `${window.location.origin}${reviewLinkPath(token, brandName, title)}`,
      postName: firstPicked ?? currentName,
      others: scope === "pick" && picked.size > 1,
      canApprove: canApprove && !approveLocked,
      // Every post it's for, as the grid lists them.
      postNames: scope === "pick" ? creatives.filter((c) => picked.has(c.id)).map((c) => c.name) : [currentName],
    });
  }

  return (
    <>
    <Modal
      // Named for the post (direct instruction): "Share Lumehouse for Review".
      title={`Share ${currentName} for Review`}
      hideCloseButton
      onClose={onClose}
      footer={
        <>
          <div className="grow" />
          {link ? (
            <button type="button" className="btn" onClick={onClose}>
              Close
            </button>
          ) : (
            <>
            <button type="button" className="btn" onClick={onClose}>
              Cancel
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={
                createLink.isPending ||
                (scope === "pick" && picked.size === 0) ||
                (passcodeOn && !passcode.trim())
              }
              onClick={handleCreate}
            >
              {createLink.isPending ? "Creating…" : "Create link"}
            </button>
            </>
          )}
        </>
      }
    >
      {link ? (
        <>
          <div className="msection-h">Link</div>
          <p className="msection-d">Ready to send — anyone with it can open the work it covers.</p>
          <div className="field">
            <label>Link</label>
            <div className="linkrow">
              <code>{link.url}</code>
            </div>
          </div>
          {/* Three ways, always all (direct instruction): the link alone,
              with step-by-step instructions, or with a short request. */}
          <div className="field">
            <label>Copy and send</label>
            <div className="sharecopy">
              {COPY_OPTIONS.filter((opt) => opt.kind !== "list" || link.postNames.length > 1).map((opt) => {
                const done = copied?.kind === opt.kind && copied.ok;
                return (
                  <button
                    key={opt.kind}
                    type="button"
                    className={done ? "btn sm copied" : "btn sm copybtn"}
                    disabled={done}
                    onMouseEnter={(e) => setPreviewing({ kind: opt.kind, rect: e.currentTarget.getBoundingClientRect() })}
                    onMouseLeave={() => setPreviewing(null)}
                    onFocus={(e) => setPreviewing({ kind: opt.kind, rect: e.currentTarget.getBoundingClientRect() })}
                    onBlur={() => setPreviewing(null)}
                    onClick={() =>
                      navigator.clipboard
                        .writeText(reviewMessage({ kind: opt.kind, postName: link.postName, others: link.others, link: link.url, canApprove: link.canApprove, clientName: brandName, postNames: link.postNames, word: social ? "post" : "asset" }))
                        .then(
                          () => setCopied({ kind: opt.kind, ok: true }),
                          () => setCopied({ kind: opt.kind, ok: false }),
                        )
                    }
                  >
                    {done ? "Copied" : opt.label.replace("Post", word.one)}
                  </button>
                );
              })}
            </div>
            {copied?.ok && (
              <span className="bsaved" role="status">
                {COPIED_NOTE[copied.kind].replace("post", word.lower)} copied. Paste it wherever you&apos;re sending it.
              </span>
            )}
            {copied && !copied.ok && (
              <span className="berr" role="status">
                Couldn&apos;t copy it here. Select the link above and copy it.
              </span>
            )}
          </div>
          <p className="sub">
            Anyone with this link can read the work covered by the scope you
            picked. Your client picks their name to comment
            {link.canApprove ? " or approve" : ""} — no account needed.
          </p>
        </>
      ) : (
        <>
          <div className="msection-h">Share</div>
          <p className="msection-d">Choose whether this link covers just the {word.lower} you&rsquo;re viewing, or several.</p>
          <div className="field">
            <div className="radios" role="radiogroup">
              {scopeOptions(word).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  className="radio"
                  aria-checked={scope === opt.value}
                  onClick={() => toggleScope(opt.value)}
                >
                  <span className="rd" />
                  <span>
                    <b>{opt.title}</b>
                    <span>{opt.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="msection-h">{word.many}</div>
          <p className="msection-d">
            {scope === "one"
              ? `Only the ${word.lower} you're viewing is included on this link.`
              : `${picked.size} selected — click ${social ? "a post" : "one"} to add or remove it.`}
          </p>
          {!social ? (
            <div className="pklist" role="group" aria-label={word.many}>
              {creatives.map((c) => {
                const on = selectedIds.has(c.id);
                const day = goLiveDay(c);
                return (
                  <button
                    key={c.id}
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    className={`pkrow${on ? " on" : ""}`}
                    disabled={scope !== "pick"}
                    onClick={() => togglePiece(c.id)}
                  >
                    <span className="pkrow-tick" aria-hidden="true" />
                    <span className="pkrow-t">
                      <b>{c.name}</b>
                      <span>{formatsLabel(postFormats(c))}</span>
                    </span>
                    <span className="pkrow-m">
                      {day && <span>{new Date(`${day}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</span>}
                      <span>{stageLabel(c.stage, "continuous")}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
          <div className="pkcard">
            <div className="fp-h">
              <span className="fp-av">
                <i />
              </span>
              <span className="fp-t">
                <b>{brandName}</b>
              </span>
            </div>
            <div className="fp-tabs" role="tablist" aria-label="Profile sections">
              <div className="fp-tab" aria-selected="true" title="Posts">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="1.5" />
                  <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
                </svg>
              </div>
              <div className="fp-tab" aria-selected="false" title="Reels">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="4" />
                  <path d="M3 8h18M8.5 3l3 5M15 3l3 5" />
                  <path d="M11 12.5l4 2.2-4 2.2z" fill="currentColor" stroke="none" />
                </svg>
              </div>
              <div className="fp-tab" aria-selected="false" title="Saved">
                <svg viewBox="0 0 24 24">
                  <path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <div className="fp-tab" aria-selected="false" title="Tagged">
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="3" width="18" height="18" rx="3" />
                  <circle cx="12" cy="10" r="3" />
                  <path d="M6.5 19a5.8 5.8 0 0 1 11 0" />
                </svg>
              </div>
            </div>
            <div className="pkgrid">
              {creatives.map((c) => (
                <PieceTile
                  key={c.id}
                  creative={c}
                  gridIds={creativeIds}
                  selected={selectedIds.has(c.id)}
                  selectable={scope === "pick"}
                  onToggle={() => togglePiece(c.id)}
                  onHoverEnter={handleHoverEnter}
                  onHoverLeave={scheduleHoverHide}
                />
              ))}
              {/* Pad up to a fixed 9 slots, matching Feed Preview — real
                  empty tiles, not just blank space. */}
              {Array.from({
                length: Math.max(0, GRID_SLOTS - creatives.length),
              }).map((_, i) => (
                <div key={`empty-${i}`} className="pktile-empty">
                  <EmptyTileArt />
                </div>
              ))}
            </div>
          </div>
          )}
          {eligibilityNote && (
            <div className={`note${eligibilityNote.tone === "warn" ? " warn" : ""}`} style={{ marginTop: 14 }}>
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 16v-5M12 8h.01" />
              </svg>
              <div>{eligibilityNote.text}</div>
            </div>
          )}

          <div className="msection-h">Link Settings</div>
          <p className="msection-d">How long it lasts, whether it needs a passcode, and what they can do with it.</p>

          <div className="frow">
            <div className="field">
              <label htmlFor="shExp">Link expires</label>
              <select
                id="shExp"
                value={expiresInDays}
                onChange={(e) => setExpiresInDays(Number(e.target.value))}
              >
                <option value={7}>In 7 days</option>
                <option value={14}>In 14 days</option>
                <option value={30}>In 30 days</option>
                <option value={0}>Never</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="shCode">Passcode</label>
              <select
                id="shCode"
                value={passcodeOn ? "on" : "off"}
                onChange={(e) => setPasscodeOn(e.target.value === "on")}
              >
                <option value="off">Not required</option>
                <option value="on">Required</option>
              </select>
            </div>
          </div>

          {passcodeOn && (
            <div className="field">
              <label htmlFor="shPasscode">Passcode</label>
              <input
                id="shPasscode"
                type="text"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="What they'll need to type in"
              />
            </div>
          )}

          <div className="srow">
            <span className="sl">
              <b>Let them approve</b>
              <span>
                {approveLocked
                  ? "Off: this client comments but doesn't approve (Client Settings → Preferences)."
                  : "Not just comment. An approval from the link is recorded against whoever gave their name."}
              </span>
            </span>
            <button
              type="button"
              className="tog"
              aria-pressed={canApprove && !approveLocked}
              aria-label="Let them approve"
              disabled={approveLocked}
              onClick={() => setCanApprove(!canApprove)}
            >
              <i />
            </button>
          </div>

          <div className="note" style={{ marginTop: 16 }}>
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 16v-5M12 8h.01" />
            </svg>
            <div>
              Anyone with the link can read the work and every public comment
              on it. Private, internal-only comments never leave the
              building.
            </div>
          </div>

          {createLink.error && (
            <p className="autherr">{errorMessage(createLink.error, "Couldn't create the link")}</p>
          )}
        </>
      )}
    </Modal>
    {previewing && link && (
      <MessagePreview
        text={reviewMessage({ kind: previewing.kind, postName: link.postName, others: link.others, link: link.url, canApprove: link.canApprove, clientName: brandName, postNames: link.postNames, word: social ? "post" : "asset" })}
        anchorRect={previewing.rect}
      />
    )}
    {hover && (
      <FeedCaptionPopover
        creative={hover.creative}
        anchorRect={hover.rect}
        onMouseEnter={cancelHoverHide}
        onMouseLeave={scheduleHoverHide}
      />
    )}
    </>
  );
}
