"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useMonthPostsStamp, useMonthReview, useRunMonthReview, useSaveMonthReview, type MonthReviewRun } from "@/hooks/use-month-review";
import { useBrandCheck, useSaveBrandCheck, useShareCheckToSlack } from "@/hooks/use-brand-check";
import { useProjectSlack, useSlackConnection } from "@/hooks/use-slack";
import { VERDICT_LABELS } from "@/lib/month-review";
import { monthLabel, monthOf } from "@/lib/monthly-strategy";
import { goLiveDay } from "@/lib/post-live";
import { Modal } from "@/components/ui/Modal";
import { FitTextarea } from "@/components/ui/FitTextarea";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { CxCell } from "@/components/project/CxCell";
import type { CreativeRow } from "@/hooks/use-creative";
import { useCopyVersions, type CopyVersionRow } from "@/hooks/use-copy-versions";
import { useCreativeVersions, versionSlides, type CreativeVersionRow } from "@/hooks/use-creative-versions";
import { useArtworkUrl } from "@/hooks/use-asset-signed-url";
import { videoFrames, type VideoFrame } from "@/lib/video-frames";
import { useCreateCreative } from "@/hooks/use-create-creative";
import { useUpdateCreativeCx } from "@/hooks/use-update-creative-cx";
import { PostChangedError, useUpdateBrief, type BriefFields } from "@/hooks/use-update-brief";
import { useTeamMembers } from "@/hooks/use-team-members";
import { useProjectTeam } from "@/hooks/use-project-team";
import { useProjectRoleParts, useProjectRoles } from "@/hooks/use-project-roles";
import { useSetCollection } from "@/hooks/use-collections";
import { CollectionPicker } from "@/components/project/CollectionPicker";
import type { Collection } from "@/lib/collections";
import { useSetCreativeLanguage, useSetCreativeVariantCounts } from "@/hooks/use-duplicate-creatives";
import { LanguageOptions } from "@/components/project/LanguageOptions";
import { useProject } from "@/hooks/use-project";
import { TeamPicker } from "@/components/ui/TeamPicker";
import { DateField, TimeField } from "@/components/ui/DateField";
import { usePostLiveDate, useSetPostLiveDate } from "@/hooks/use-post-live-date";
import { columnHint, columnsWithoutField, typeFormatCategories, typeWorkflow } from "@/lib/project-type-columns";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useCustomColumns } from "@/hooks/use-custom-columns";
import {
  useUploadCarouselVersion,
  type SlideSource,
  type UploadProgress,
} from "@/hooks/use-upload-creative-version";
import { UploadProgressBar } from "./UploadProgressBar";
import { VersionStrip, type ShownVersion } from "./VersionStrip";
import { useSaveCopyFields } from "@/hooks/use-save-copy-fields";
import { useUpdateCopyVersion } from "@/hooks/use-update-copy-version";
import { useRefreshWiifmNote } from "@/hooks/use-refresh-wiifm-note";
import { CopyChat } from "@/components/creative-review/CopyChat";
import { useDeletePostVersion } from "@/hooks/use-delete-post-version";
import { useClearArtwork } from "@/hooks/use-clear-artwork";
import { artworkChangeReasons } from "@/lib/format-change";
import { useComments } from "@/hooks/use-comments";
import { useAgencyAiSettings } from "@/hooks/use-agency-ai-settings";
import { useAgencyKnowledge } from "@/hooks/use-agency-knowledge";
import { useKnowledgeEntries } from "@/hooks/use-knowledge-entries";
import { useRepeatIssueCount } from "@/hooks/use-repeat-issues";
import {
  formatsLabel,
  copyFieldsFor,
  postFormats,
  frameLimits,
  aspectRatioCss,
  copyFieldLabel,
  copyVariantsNote,
  hasCopyVariants,
  variantCountsOf,
  CAPTION_VARIANTS,
  NEW_POST_VARIANT_COUNTS,
  MAX_VARIANTS,
  VARIANT_LETTERS,
  type VariantCounts,
  hasVideoFormat,
  storedSlideCount,
  wordsOnly,
  formatRatio,
  type FormatSizes,
} from "@/lib/formats";
import { slideFields, tidySlideText } from "@/lib/slide-text";
import {
  DesignerNotesChangedError,
  NO_NOTES,
  knownFrom,
  sameNotes,
  useDesignerNoteVersions,
  useSaveDesignerNotes,
  type DesignerNotes,
  type KnownNotes,
} from "@/hooks/use-designer-notes";
import { NotesText } from "@/components/creative-review/NotesText";
import { ProofreadList } from "@/components/creative-review/ProofreadList";
import { useCreateComment } from "@/hooks/use-create-comment";
import { useRunProofread } from "@/hooks/use-proofread";
import { ThumbnailSection } from "@/components/creative-review/ThumbnailSection";
import { useThumbnailVersions } from "@/hooks/use-thumbnails";
import { ProductionChangedError, useProductionVersions, useSaveProduction, useDeleteProductionVersion, type ProductionField } from "@/hooks/use-production-versions";
import { copyCaption } from "@/lib/copy-text";
import { ListEditor } from "@/components/ui/ListEditor";
import { linkHref, tidyReferences } from "@/lib/links";
import { FormatPicker } from "./FormatPicker";
import { FormatSizeFields } from "./FormatSizeFields";
import {
  applySlideDraft,
  checkPointersMessage,
  slideTextAsFields,
  slideTextFields,
  VO_FIELD,
  THUMB_TEXT_FIELD,
  type CopyChatScope,
  type CopyChatField as CopyFieldSpec,
} from "@/lib/ai/copy-chat";
import { buildCheckPrompt, parseCheckFindings, type CheckFinding } from "@/lib/ai/build-check-prompt";
import type { VoCheckResult } from "@/lib/ai/build-vo-check-prompt";
import { SECTION_LABELS_FOR_AI, isPendingNote } from "@/lib/knowledge-sections";
import { modelById } from "@/lib/ai/models";
import { errorMessage } from "@/lib/errors";
import { VoicePost } from "@/components/creative-review/VoicePost";
import { DesignDirection } from "@/components/creative-review/DesignDirection";
import { directionAsDesignNote, type DesignDirection as DesignDirectionBody, type DesignDirectionOption } from "@/lib/ai/design-direction";
import { ReferenceImages, imageFiles } from "@/components/creative-review/ReferenceImages";
import { uploadReferenceImages } from "@/hooks/use-reference-images";
import { ConceptChangedError, useSaveConcept } from "@/hooks/use-save-concept";
import { saveDirectionsForNewPost, type DesignDirectionRow } from "@/hooks/use-design-directions";
import { useQueryClient } from "@tanstack/react-query";
import type { VoicePostFields } from "@/lib/ai/voice-post";
import { itemWord } from "@/lib/item-word";
import { useProjectTypes } from "@/hooks/use-project-types";
import { fieldSectionOf, fieldSectionTab, type FieldSection } from "@/lib/field-sections";
import { useAssetLink, useSaveAssetLink } from "@/hooks/use-asset-links";
import { AiErrorText } from "@/components/ai/AiErrorText";

const KNOWLEDGE_SECTION_LABELS: Record<string, string> = SECTION_LABELS_FOR_AI;

// Production (direct instruction): the words for making the creative,
// between the Brief and the Content.
type Tab = "brief" | "production" | "upload" | "checks";

// Where the cursor goes when the window opens from a table's Pending
// cell (direct instruction): that field, on its tab, ready for input.
// A table cell's Edit opens the window at its field (direct instruction:
// no cell is edited in place): the fixed fields, Notes for Designer,
// Principles, and each project field by its key ("cx:<key>").
export type FocusTarget =
  | "name"
  // Its Live Date (phase208), from the table's Live Date.
  | "liveDate"
  | "team"
  | "concept"
  | "slides"
  | "voiceover"
  | "artwork"
  // A video's Thumbnail slot (phase118), from the table's Add Thumbnail.
  | "thumbnail"
  // Where the finished work is, from its own columns.
  | "finalAsset"
  | "finalThumbnail"
  | "imageOnText"
  // A video's Thumbnail Text on Image (direct instruction, 9 Dec 2026).
  | "thumbnailText"
  | "copy"
  | "alt"
  | "notes"
  | "principles"
  | "format"
  | `cx:${string}`
  // One copy field (a Meta ad's Caption B, say), from its table column.
  | `copy:${string}`;
const focusOf = (t: FocusTarget): { tab: Tab; selector: string } =>
  t.startsWith("copy:")
    ? { tab: "upload", selector: `[data-copy-field="${t.slice(5)}"] textarea, [data-copy-field="${t.slice(5)}"] input` }
    : t.startsWith("cx:")
    ? { tab: "brief", selector: `[data-cx="${t.slice(3)}"] textarea, [data-cx="${t.slice(3)}"] input, [data-cx="${t.slice(3)}"] select, [data-cx="${t.slice(3)}"] button` }
    : FOCUS[t as Exclude<FocusTarget, `cx:${string}` | `copy:${string}`>];
const FOCUS: Record<Exclude<FocusTarget, `cx:${string}` | `copy:${string}`>, { tab: Tab; selector: string }> = {
  notes: { tab: "brief", selector: "#nbNotes" },
  principles: { tab: "brief", selector: "#nbPrinciples" },
  name: { tab: "brief", selector: "#nbName" },
  liveDate: { tab: "brief", selector: "#nbLive" },
  format: { tab: "brief", selector: "#nbFmt" },
  team: { tab: "brief", selector: "#nbTeam" },
  concept: { tab: "brief", selector: "#nbConcept" },
  slides: { tab: "brief", selector: "#nbSlides" },
  voiceover: { tab: "production", selector: "#nbVo" },
  artwork: { tab: "upload", selector: ".mtabbody .cslot-add" },
  thumbnail: { tab: "upload", selector: '[aria-label="Add the thumbnail"], [aria-label="Replace the thumbnail"]' },
  finalAsset: { tab: "upload", selector: "#assetLink" },
  finalThumbnail: { tab: "upload", selector: "#thumbLink" },
  imageOnText: { tab: "production", selector: '[data-focus="imageOnText"] textarea' },
  thumbnailText: { tab: "production", selector: "#nbThumbText" },
  copy: { tab: "upload", selector: '[data-focus="copy"] textarea, [data-focus="copy"] input' },
  alt: { tab: "upload", selector: '[data-focus="alt"] textarea, [data-focus="alt"] input' },
};

// Long-form fields get a textarea, short ones a single-line input — same
// split the prototype's own capField rendering makes (frank-prototype.html).
const EMPTY_NOTES: DesignerNotes = { overall: "", slides: [] };

const LONG_COPY_FIELDS = new Set(["caption", "description", "body", "notes", "bullets", ...CAPTION_VARIANTS]);

// Saving used to insert a new copy_versions row unconditionally, even when
// nothing about the fields had actually changed (e.g. opening the modal and
// pressing Save without touching Copy at all). Compared against the merge
// saveCopyIfChanged actually sends (existing fields + draft fields), not
// draftFields alone — a field this format doesn't use, or one carried over
// unedited from the latest version, must not register as a "change".
function fieldsEqual(a: Record<string, string>, b: Record<string, string>): boolean {
  const aKeys = Object.keys(a).sort();
  const bKeys = Object.keys(b).sort();
  if (aKeys.length !== bKeys.length) return false;
  return aKeys.every((key, i) => key === bKeys[i] && a[key] === b[key]);
}

// Replaces three separate entry points (New Brief, Upload or Edit, Draft
// from Brief) with one window: a Brief tab (what's being made and why —
// never the caption) and a Content tab (the artwork, the caption
// fields, Draft from Brief, and the three checks). A deliberate, conscious
// reversal of this app's own documented "briefing and upload are different
// moments" decision (project-details/frank-developer-handover.docx) — the
// doc itself says changing a decision is fine, only doing it unknowingly
// isn't, so this comment is that record.
type CreativeModalProps =
  | {
      mode: "create";
      projectId: string;
      clientId: string;
      delivery: "scheduled" | "continuous";
      onCreated?: (scheduledAt: string | null, dueOn: string | null) => void;
      onClose: () => void;
    }
  | {
      mode: "edit";
      creative: CreativeRow;
      // Full history, newest first (useCreativeVersions/useCopyVersions'
      // own order) — not just the latest. Version tabs need to browse it.
      creativeVersions: CreativeVersionRow[];
      copyVersions: CopyVersionRow[];
      initialTab?: Tab;
      initialFocus?: FocusTarget;
      // A saved check to show as it opens (phase174: Share to Slack's link):
      // Check Brand, scrolled to; or Check the Month's window, for a month.
      openCheck?: { kind: "brand" | "month"; month?: string | null };
      // Others on the team with this post's Edit window open (phase82).
      othersEditing?: string[];
      onCreativeVersionCreated: (versionId: string) => void;
      onCopyVersionCreated: (versionId: string) => void;
      onClose: () => void;
    };

type CheckKind = "brand" | "wiifm" | "creative" | "design";

// In this order on the Checks tab: Brand first (direct instruction).
const CHECK_LABELS: Record<CheckKind, string> = {
  brand: "Check Brand",
  wiifm: "Check WIIFM",
  creative: "Check Creative",
  design: "Check Design",
};

// Each check is now its own section on the Checks tab (same footing as
// Creative/Copy on the Content tab) — this is what sits under its
// .msection-h, describing what the section checks for, not what's
// currently in it.
const CHECK_SECTION_DESCRIPTIONS: Record<CheckKind, string> = {
  wiifm:
    "Whether this copy leads with a real reader benefit, and draws on the workspace's own reference material.",
  brand: "Whether this copy fits this client's brand knowledge — tone, client rules, and anything else documented for them.",
  creative:
    "Whether each slide of the latest artwork says what its Text on Image says: missing or changed words, misspellings, wrong numbers. On a video, Frank reads a frame every 2 seconds and the thumbnail, then gives its view of the hook, story, pacing, sound-off viewing, safe zones, brand and call to action.",
  design:
    "The latest artwork's logo size and position and its fonts, against this client's last 10 Approved or Live pieces and any fonts named in their Knowledge, and its visual hierarchy: alignment, size, proximity and spacing. On a video, its frames and thumbnail.",
};

// The two checks that read the artwork (direct instruction), each its own
// route; they share the findings box and Add To Comments.
const ARTWORK_CHECKS = {
  creative: {
    endpoint: "/api/ai/check-creative",
    needsText: true,
    source: () => "Checked the latest artwork against its saved Text on Image.",
    what: "on the artwork",
  },
  design: {
    endpoint: "/api/ai/check-design",
    needsText: false,
    source: (compared: number | undefined) =>
      compared
        ? `Checked the latest artwork against this client's last ${compared === 1 ? "Approved or Live piece" : `${compared} Approved or Live pieces`}.`
        : "No earlier Approved or Live pieces with artwork to compare with, so the artwork was judged on its own.",
    what: "in the design",
  },
} as const;

// What a check on a video read (3 Dec 2026): its frames, every 2 seconds
// with repeats left out, and its thumbnail.
function videoSource(kind: "creative" | "design", video: { frames: number; thumbnail: boolean }, compared: number | undefined): string {
  const read = `${video.frames} frame${video.frames === 1 ? "" : "s"} of the latest video${video.thumbnail ? " and its thumbnail" : ""}`;
  if (kind === "creative") return `Checked ${read}. Frank can't hear the sound, so it went by the VO script.`;
  return compared
    ? `Checked ${read} against this client's last ${compared === 1 ? "Approved or Live piece" : `${compared} Approved or Live pieces`}.`
    : `Checked ${read} on their own: no earlier Approved or Live pieces with artwork to compare with.`;
}

// While a check runs (direct instruction): as proofreading's wait, with
// Draft with Frank's dots.
function CheckWait() {
  return (
    <p className="proof-note check-wait ai-working" role="status">
      Frank is checking
      <span className="cchat-dots" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </p>
  );
}

// A check's findings as a comment's words: the check, then each finding.
function checkCommentText(label: string, findings: { title: string; body: string }[], lead?: string): string {
  return [`${label}${lead ? `: ${lead.trim()}` : ""}`, ...findings.map((f) => `${f.title}: ${f.body.trim()}`)].join("\n\n");
}

// Add To Comments on every check (direct instruction): a box under the
// result, filled with it, to edit and then post, Private unless switched
// off. The post's own comment box is behind this window, so it's here.
function CheckComment({
  creativeId,
  versionId = null,
  text,
  disabled = false,
  hint,
  onPosted,
  beside,
}: {
  creativeId: string;
  // The artwork version a comment from an artwork check is about.
  versionId?: string | null;
  // What the box is filled with as it opens.
  text: string;
  disabled?: boolean;
  hint?: string;
  onPosted?: () => void;
  // Another action beside Add To Comments (Draft With Frank).
  beside?: React.ReactNode;
}) {
  const comment = useCreateComment(creativeId);
  const [draft, setDraft] = useState<string | null>(null);
  const [internal, setInternal] = useState(true);
  const [posted, setPosted] = useState<"private" | "public" | null>(null);
  // Opened with the caret after the words, ready to add to them.
  const box = useRef<HTMLTextAreaElement>(null);
  const opened = draft !== null;
  useEffect(() => {
    const el = box.current;
    if (!opened || !el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [opened]);

  if (draft === null)
    return (
      <div className="creative-proof-add">
        <button
          type="button"
          className="btn sm"
          disabled={disabled}
          onClick={() => {
            comment.reset();
            setPosted(null);
            setInternal(true);
            setDraft(text);
          }}
        >
          Add To Comments
        </button>
        {beside}
        {(posted || hint) && (
          <span className="tdim">
            {posted === "private" ? "Added to the comments, for your team only." : posted === "public" ? "Added to the comments." : hint}
          </span>
        )}
      </div>
    );

  const post = () => {
    if (!draft.trim() || comment.isPending) return;
    const visibility = internal ? "private" : "public";
    comment.mutate(
      { body: draft.trim(), parentId: null, visibility, creativeVersionId: versionId },
      {
        onSuccess: () => {
          setDraft(null);
          setPosted(visibility);
          onPosted?.();
        },
      },
    );
  };
  return (
    <div className="checkcmt">
      <textarea
        className="bin"
        aria-label="Comment to add"
        ref={box}
        rows={6}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
      />
      <div className="checkcmt-f">
        <label className="intog">
          <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} />
          <span className="lockic">
            <svg viewBox="0 0 24 24">
              <rect x="3" y="11" width="18" height="11" rx="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
          </span>
          Private
        </label>
        <div className="grow" />
        <button type="button" className="btn sm" disabled={comment.isPending} onClick={() => setDraft(null)}>
          Cancel
        </button>
        <button type="button" className="btn primary sm" disabled={!draft.trim() || comment.isPending} onClick={post}>
          {comment.isPending ? "Posting…" : "Post"}
        </button>
      </div>
      {comment.error && <p className="berr">{errorMessage(comment.error, "Couldn't add the comment")}</p>}
    </div>
  );
}

function FindingsList({ findings }: { findings: { tone: "ok" | "warn"; title: string; body: string }[] }) {
  return (
    <>
      {findings.map((f, i) => (
        <div className={`checkfind ${f.tone}`} key={i}>
          <span className="dot" />
          <div>
            <b>{f.title}</b>
            <p>{f.body}</p>
          </div>
        </div>
      ))}
    </>
  );
}

// "Check Creative" (direct instruction): the latest uploaded artwork, slide
// by slide, against its saved Text on Image, read by the AI
// (app/api/ai/check-creative). "Check Design" (direct instruction): its
// logo, fonts and hierarchy (app/api/ai/check-design). Button-run, as the
// other checks are.
function ArtworkCheck({
  kind,
  creativeId,
  versionId,
  hasArtwork,
  hasText,
  videoKey,
}: {
  kind: "creative" | "design";
  creativeId: string;
  // The latest artwork's version, which a comment from here is about.
  versionId: string | null;
  hasArtwork: boolean;
  hasText: boolean;
  // The latest artwork when it's one video: its frames go with the check.
  videoKey: string | null;
}) {
  const check = ARTWORK_CHECKS[kind];
  const videoUrl = useArtworkUrl(videoKey ?? undefined);
  const [findings, setFindings] = useState<CheckFinding[] | null>(null);
  const [compared, setCompared] = useState<number | undefined>(undefined);
  const [video, setVideo] = useState<{ frames: number; thumbnail: boolean } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  // By finding, while the window's open: acknowledged, ignored, or posted.
  const [marks, setMarks] = useState<Record<number, "ack" | "ignored" | "posted">>({});
  // A video's words are checked when written; its view is given either way.
  const canRun = hasArtwork && (hasText || !check.needsText || !!videoKey);

  async function run() {
    if (!canRun || running) return;
    setRunning(true);
    setError(null);
    setMarks({});
    try {
      let sent: { frames: VideoFrame[]; duration: number } | null = null;
      if (videoKey) {
        const url = videoUrl.data ?? (await videoUrl.refetch()).data;
        if (!url) throw new Error("Frank couldn't open this video to read its frames.");
        sent = await videoFrames(videoKey, url);
      }
      const res = await fetch(check.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creativeId, ...(sent ? { frames: sent.frames, duration: sent.duration } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't run this check");
      setFindings(data.findings);
      setCompared(data.compared);
      setVideo(data.video ?? null);
    } catch (err) {
      setError(errorMessage(err, "Couldn't run this check"));
    } finally {
      setRunning(false);
    }
  }

  const disabledReason = !hasArtwork
    ? kind === "design"
      ? "Upload the artwork first, then check its design."
      : "Upload the artwork first, then check it against its Text on Image."
    : check.needsText && !hasText && !videoKey
      ? "Write the Text on Image on the Production tab first, then check the artwork against it."
      : null;

  const warns = (findings ?? []).map((f, i) => ({ f, i })).filter(({ f }) => f.tone === "warn");
  const open = warns.filter(({ i }) => marks[i] !== "ignored");
  const matched = (findings ?? []).filter((f) => f.tone === "ok").map((f) => f.title);
  const acked = warns.filter(({ i }) => marks[i] === "ack");
  const mark = (i: number, m: "ack" | "ignored" | null) =>
    setMarks((all) => {
      const next = { ...all };
      if (m) next[i] = m;
      else delete next[i];
      return next;
    });

  // The acknowledged, as a comment to edit and post (direct instruction).
  const commentText = checkCommentText(
    CHECK_LABELS[kind],
    acked.map(({ f }) => f),
    `${acked.length} thing${acked.length === 1 ? "" : "s"} to fix ${video ? "in the video" : check.what}.`,
  );
  const markPosted = () =>
    setMarks((all) => {
      const next = { ...all };
      for (const { i } of acked) next[i] = "posted";
      return next;
    });

  return (
    <div className="field">
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <button type="button" className="btn sm primary" disabled={running || !canRun} onClick={run}>
          {running ? "Checking…" : CHECK_LABELS[kind]}
        </button>
        {error && <span className="berr"><AiErrorText text={error} /></span>}
      </div>
      {!running && disabledReason && <p className="msection-empty" style={{ marginBottom: 6 }}>{disabledReason}</p>}
      {running && <CheckWait />}
      {!running && findings && findings.length > 0 && (
        <>
          {/* As the Content tab's proofread (direct instruction): what to
              look at, each to Acknowledge or Ignore. */}
          <div className="proof creative-proof" role="region" aria-label={`${CHECK_LABELS[kind]} findings`}>
            <div className="proof-h">
              <b>{CHECK_LABELS[kind]}</b>
              <span className="tdim">
                {open.length
                  ? `${open.length} to look at${matched.length ? `; ${matched.join(", ")} ${kind === "design" || video ? (matched.length === 1 ? "looks right" : "look right") : matched.length === 1 ? "matches" : "match"}` : ""}`
                  : warns.length
                    ? "Nothing left to look at"
                    : kind === "design" || video
                      ? `${matched.join(", ").replace(/, ([^,]*)$/, " and $1")} all look right`
                      : "Every one matches its Text on Image"}
              </span>
            </div>
            {open.length > 0 && (
              <ul>
                {open.map(({ f, i }) => (
                  <li key={i} className={marks[i] === "ack" || marks[i] === "posted" ? "ack" : undefined}>
                    <span className="proof-t">
                      <span className="proof-f">{f.title}</span>
                      {f.body}
                    </span>
                    <span className="proof-acts">
                      {marks[i] === "posted" ? (
                        <span className="proof-done">In comments</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="proof-pill fix"
                            aria-pressed={marks[i] === "ack"}
                            aria-label={`Acknowledge: ${f.title}`}
                            onClick={() => mark(i, marks[i] === "ack" ? null : "ack")}
                          >
                            {marks[i] === "ack" ? "Acknowledged" : "Acknowledge"}
                          </button>
                          <button
                            type="button"
                            className="proof-pill"
                            aria-label={`Ignore: ${f.title}`}
                            onClick={() => mark(i, "ignored")}
                          >
                            Ignore
                          </button>
                        </>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {warns.length > 0 && (
            <CheckComment
              creativeId={creativeId}
              versionId={versionId}
              text={commentText}
              disabled={!acked.length}
              hint={acked.length ? undefined : "Acknowledge what needs fixing, then add it to the comments."}
              onPosted={markPosted}
            />
          )}
          <p className="checksource">{video ? videoSource(kind, video, compared) : check.source(compared)}</p>
        </>
      )}
    </div>
  );
}

// brand's wording matters more than it looks: an earlier version ending
// "...and flag anywhere the copy drifts from it" reliably triggered
// Claude's own safety refusal (stop_reason "refusal", zero content)
// whenever a PDF was attached — reproduced consistently (8/8) against the
// real API while building this, isolated down to that exact closing
// clause (dropping only "protected terms" made no difference; dropping
// "flag anywhere...drifts" did). Rewording to "note anything worth
// reconsidering" produces the identical check with no refusals (0/8
// across repeated real calls) — a phrasing constraint, not a feature
// change, so if this needs editing again, re-test against a PDF
// attachment before assuming a wording tweak is safe.
const CHECK_INTROS: Record<"brand" | "wiifm", string> = {
  wiifm:
    "You check ad/social copy for its WIIFM (\"what's in it for me\") strength — whether it leads with a concrete reader benefit rather than a brand-centred claim, and whether it draws on a persuasion principle the agency has documented.",
  brand:
    "You review ad/social copy against this specific client's own brand knowledge — tone of voice, audience, protected terms, and anything else documented for them — and note anything worth reconsidering.",
};
const CHECK_REFERENCE_LABELS: Record<"brand" | "wiifm", string> = {
  wiifm: "Workspace reference material",
  brand: "Client knowledge",
};
const CHECK_AGAINST_LABELS: Record<"brand" | "wiifm", string> = {
  wiifm: "the workspace's Reference Material (Settings > Knowledge)",
  brand: "this client's Knowledge",
};
const CHECK_EMPTY_REFERENCE: Record<"brand" | "wiifm", string> = {
  wiifm: "No workspace Reference Material yet — add some in Settings > Knowledge to make this check meaningful.",
  brand: "No Knowledge entries yet for this client — add some to make this check meaningful.",
};
const CHECK_FINDING_COUNT = 3;

interface CheckAttachmentRef {
  storageKey: string;
  mimeType: string;
  title: string;
}

function LiveCheck({
  kind,
  creativeId,
  onDraft,
  agencyId,
  concept,
  copyText,
  referenceNotes,
  attachments,
  knowledgeLoading,
  projectId,
  copyVersionNo,
}: {
  kind: "brand" | "wiifm";
  creativeId: string;
  // Draft with Frank opened with these pointers (direct instruction);
  // none where it can't open.
  onDraft?: (message: string) => void;
  agencyId: string | undefined;
  concept: string | null;
  copyText: string;
  referenceNotes: string[];
  // PDF Reference Material/Knowledge — no body to fold into
  // referenceNotes, sent to the API route by reference (storage key), not
  // by value, so the route can read the actual bytes server-side.
  attachments: CheckAttachmentRef[];
  // Reference Material/Knowledge is fetched by the parent, already loaded
  // for Draft's own use — usually settled well before a real user reaches
  // this button. Still tracked explicitly so an empty array while still
  // loading doesn't get mistaken for "genuinely no knowledge configured".
  knowledgeLoading: boolean;
  // Check Brand's saved check and Slack (phase174): the post's project, and
  // the copy version saved now, which a saved check is compared against.
  projectId?: string;
  copyVersionNo?: number | null;
}) {
  const [findings, setFindings] = useState<CheckFinding[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  // Check Brand keeps its last saved check and shares it (phase174); Check
  // WIIFM doesn't.
  const keeps = kind === "brand";
  const savedCheck = useBrandCheck(keeps ? creativeId : null);
  const saveCheck = useSaveBrandCheck(creativeId);
  const share = useShareCheckToSlack();
  const slack = useSlackShareReady(keeps ? agencyId : undefined, keeps ? projectId : undefined);
  // This run saved (Save, or Share's save first).
  const [runSaved, setRunSaved] = useState(false);
  const [shared, setShared] = useState<string | null>(null);
  const [keepError, setKeepError] = useState<string | null>(null);
  const saved = keeps ? (savedCheck.data ?? null) : null;
  // What's shown: this run, else the saved check.
  const shown = findings ?? saved?.findings ?? null;
  const unsaved = keeps && !!findings && !runSaved;
  async function keep() {
    if (!unsaved || !findings) return;
    await saveCheck.mutateAsync({ findings, copyVersionNo: copyVersionNo ?? null });
    setRunSaved(true);
  }
  async function shareIt() {
    setKeepError(null);
    setShared(null);
    try {
      await keep();
      const r = await share.mutateAsync({ creativeId, kind: "brand" });
      setShared(r.channel ? `Shared to #${r.channel}.` : "Shared to Slack.");
    } catch (e) {
      setKeepError(errorMessage(e, "Couldn't share it to Slack"));
    }
  }

  const hasReference = referenceNotes.length > 0 || attachments.length > 0;
  const canRun = !!agencyId && !knowledgeLoading && !!copyText.trim() && hasReference;

  // Button-triggered, same as Draft's own runDraft() — this section is
  // always mounted now (its own place on the Checks tab, not something
  // that opens/closes), so there's no "just mounted" moment to hang an
  // auto-run effect off of. The reason a disabled button is disabled is
  // shown next to it instead of replacing the whole section.
  async function run() {
    if (!canRun || running) return;
    setRunning(true);
    setError(null);
    setRunSaved(false);
    setShared(null);
    setKeepError(null);
    try {
      const prompt = buildCheckPrompt({
        intro: CHECK_INTROS[kind],
        concept,
        copyText,
        referenceLabel: CHECK_REFERENCE_LABELS[kind],
        referenceNotes,
        attachmentTitles: attachments.map((a) => a.title),
        findingCount: CHECK_FINDING_COUNT,
      });
      const res = await fetch("/api/ai/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agencyId, prompt, attachments }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't run this check");
      setFindings(parseCheckFindings(data.text));
    } catch (err) {
      setError(errorMessage(err, "Couldn't run this check"));
    } finally {
      setRunning(false);
    }
  }

  const disabledReason = knowledgeLoading
    ? null
    : !copyText.trim()
      ? `Add some copy first, then check it against ${CHECK_AGAINST_LABELS[kind]}.`
      : !hasReference
        ? CHECK_EMPTY_REFERENCE[kind]
        : null;

  return (
    <div className="field">
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
        <button type="button" className="btn sm primary" disabled={running || !canRun} onClick={run}>
          {running ? "Checking…" : CHECK_LABELS[kind]}
        </button>
        {error && <span className="berr"><AiErrorText text={error} /></span>}
      </div>
      {!running && disabledReason && <p className="msection-empty" style={{ marginBottom: 6 }}>{disabledReason}</p>}
      {running && <CheckWait />}
      {!running && shown && shown.length > 0 && (
        <div>
          {keeps && !findings && saved && (
            <p className="checksource">
              Saved {new Date(saved.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
              {saved.copy_version_no ? `, checked against copy V${saved.copy_version_no}` : ""}.
              {(copyVersionNo ?? null) !== (saved.copy_version_no ?? null) && " The copy has changed since: check it again to see it as it is now."}
            </p>
          )}
          <FindingsList findings={shown} />
          <p className="checksource">Checked against {CHECK_AGAINST_LABELS[kind]}.</p>
          {keeps && (
            <CheckKeep
              unsaved={unsaved}
              saving={saveCheck.isPending}
              onSave={() => {
                setKeepError(null);
                keep().catch((e) => setKeepError(errorMessage(e, "Couldn't save the check")));
              }}
              onShare={() => void shareIt()}
              sharing={share.isPending}
              shared={shared}
              error={keepError}
              slack={slack}
              canShare
            />
          )}
          <CheckComment
            creativeId={creativeId}
            text={checkCommentText(CHECK_LABELS[kind], shown)}
            beside={
              // The pointers to act on, not the ones it found fine.
              onDraft && shown.some((f) => f.tone === "warn") ? (
                <button
                  type="button"
                  className="btn sm btn-frank"
                  onClick={() =>
                    onDraft(checkPointersMessage(CHECK_LABELS[kind], shown.filter((f) => f.tone === "warn")))
                  }
                >
                  <svg className="aicon" viewBox="0 0 24 24">
                    <path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3z" />
                  </svg>
                  Draft With Frank
                </button>
              ) : null
            }
          />
        </div>
      )}
      {!running && findings && findings.length === 0 && <p className="sub">No findings came back — try again.</p>}
    </div>
  );
}

// "Check VO and Text on Image" (direct instruction): a video post's VO and
// its Text on Image side by side, with Frank's note on where they differ in
// wording or in meaning (app/api/ai/check-vo). Checks what the window
// holds, saved or not; runs as it opens, and again on Check Again.
function VoCheckWindow({
  creativeId,
  vo,
  texts,
  noun,
  onClose,
}: {
  creativeId: string;
  vo: string;
  // One per slide for a carousel, else the one Text on Image.
  texts: string[];
  noun: string;
  onClose: () => void;
}) {
  const [result, setResult] = useState<VoCheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  const run = useCallback(async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/check-vo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creativeId, vo, texts, noun }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Couldn't run this check");
      setResult(data as VoCheckResult);
    } catch (err) {
      setError(errorMessage(err, "Couldn't run this check"));
    } finally {
      setRunning(false);
    }
  }, [creativeId, vo, texts, noun]);

  // Once, as the window opens.
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    void run();
  }, [run]);

  return (
    <Modal
      hideCloseButton
      size="lg"
      title="Check VO and Text on Image"
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
          <button type="button" className="btn primary" disabled={running} onClick={() => void run()}>
            {running ? "Checking…" : "Check Again"}
          </button>
        </>
      }
    >
      <div className="vocheck-cols">
        <section className="vocheck-col" aria-label="VO">
          <div className="vocheck-col-h">VO</div>
          <p className="fd-d">{vo.trim()}</p>
        </section>
        <section className="vocheck-col" aria-label="Text on Image">
          <div className="vocheck-col-h">Text on Image</div>
          {texts.length > 1 ? (
            texts.map((t, i) => (
              <div className="vocheck-slide" key={i}>
                <span className="tdim">
                  {noun} {i + 1}
                </span>
                <p className="fd-d">{t.trim() || "—"}</p>
              </div>
            ))
          ) : (
            <p className="fd-d">{(texts[0] ?? "").trim()}</p>
          )}
        </section>
      </div>
      <div className="vocheck-result" role="region" aria-label="Frank's check" aria-busy={running}>
        {running ? (
          <CheckWait />
        ) : error ? (
          <p className="autherr"><AiErrorText text={error} /></p>
        ) : result ? (
          <>
            <div className={`checkfind ${result.same ? "ok" : "warn"}`}>
              <span className="dot" />
              <div>
                <b>{result.same ? "Same message" : "They differ"}</b>
                <p>{result.summary}</p>
              </div>
            </div>
            {result.mismatches.map((m, i) => (
              <div className="checkfind warn" key={i}>
                <span className="dot" />
                <div>
                  <b>
                    <span className={`tag ${m.kind === "meaning" ? "blue" : "amber"}`}>
                      {m.kind === "meaning" ? "Meaning" : "Wording"}
                    </span>{" "}
                    {m.title}
                  </b>
                  <p>{m.body}</p>
                </div>
              </div>
            ))}
            <div className="vocheck-add">
              <CheckComment
                creativeId={creativeId}
                text={checkCommentText(
                  "Check VO and Text on Image",
                  result.mismatches.map((m) => ({ title: `${m.kind === "meaning" ? "Meaning" : "Wording"}, ${m.title}`, body: m.body })),
                  result.summary,
                )}
              />
            </div>
          </>
        ) : null}
      </div>
    </Modal>
  );
}

// Whether a check can be shared to Slack (phase174): the workspace
// connected and the post's project given a channel; why not, when not.
function useSlackShareReady(agencyId: string | undefined, projectId: string | undefined) {
  const conn = useSlackConnection(agencyId);
  const project = useProjectSlack(conn.data ? projectId : undefined);
  if (conn.isPending || (conn.data && project.isPending)) return { ready: false, reason: null, channel: null };
  if (!conn.data) return { ready: false, reason: "Connect Slack in Workspace Settings → Connections → Slack to share checks.", channel: null };
  if (!project.data?.channel_id) return { ready: false, reason: "Pick a Slack channel in the project's Settings to share checks.", channel: null };
  return { ready: true, reason: null, channel: project.data.channel_name ?? null };
}

// Save and Share to Slack, under a check (phase174, direct instruction):
// Save keeps the run as the saved check, over the last one; Share posts
// the saved check to the project's channel, saving the run first.
function CheckKeep({
  unsaved,
  saving,
  onSave,
  onShare,
  sharing,
  shared,
  error,
  slack,
  canShare,
}: {
  unsaved: boolean;
  saving: boolean;
  onSave: () => void;
  onShare: () => void;
  sharing: boolean;
  shared: string | null;
  error: string | null;
  slack: { ready: boolean; reason: string | null };
  canShare: boolean;
}) {
  return (
    <div className="checkkeep">
      <div className="checkkeep-btns">
        {unsaved && (
          <button type="button" className="btn sm" disabled={saving || sharing} onClick={onSave}>
            {saving ? "Saving…" : "Save"}
          </button>
        )}
        <button type="button" className="btn sm" disabled={!slack.ready || !canShare || sharing || saving} onClick={onShare}>
          {sharing ? "Sharing…" : "Share to Slack"}
        </button>
      </div>
      {error ? (
        <p className="autherr">{error}</p>
      ) : shared ? (
        <p className="checkkeep-note">{shared}</p>
      ) : slack.reason ? (
        <p className="checkkeep-note">{slack.reason}</p>
      ) : null}
    </div>
  );
}

// Check the Month (phase173, direct instruction): Frank's review of the
// direction of this post's month in its project, as a whole, against the
// client's Knowledge and the month's strategy. The saved review shows as it
// opens; with none yet, it's written (and saved) as it opens. Run Again
// shows a new one, kept only on Save (phase174, decided directly), so a
// teammate's saved review isn't written over by a run to look.
function MonthCheckWindow({
  projectId,
  month,
  creativeId,
  agencyId,
  onClose,
}: {
  projectId: string;
  month: string;
  creativeId: string;
  agencyId: string | undefined;
  onClose: () => void;
}) {
  const saved = useMonthReview(projectId, month);
  const stamp = useMonthPostsStamp(projectId, month);
  const run = useRunMonthReview(projectId, month);
  const save = useSaveMonthReview(projectId, month);
  const share = useShareCheckToSlack();
  const slack = useSlackShareReady(agencyId, projectId);
  // A run not saved yet.
  const [fresh, setFresh] = useState<MonthReviewRun["row"] | null>(null);
  const [shared, setShared] = useState<string | null>(null);
  const [keepError, setKeepError] = useState<string | null>(null);
  const runNow = useCallback(() => {
    setShared(null);
    setKeepError(null);
    run.mutate(undefined, { onSuccess: (r) => setFresh(r.saved ? null : r.row) });
  }, [run]);
  // Once, as it opens, when there's no review of this month yet.
  const ran = useRef(false);
  useEffect(() => {
    if (ran.current || saved.isPending || saved.isError || saved.data) return;
    ran.current = true;
    runNow();
  }, [saved.isPending, saved.isError, saved.data, runNow]);

  const row = fresh ?? saved.data ?? null;
  const review = row?.review ?? null;
  const changed =
    !fresh && !!row && !!stamp.data && (stamp.data.count !== row.post_count || (stamp.data.at ?? "") > (row.posts_at ?? ""));
  async function keep() {
    if (!fresh) return;
    await save.mutateAsync(fresh);
    setFresh(null);
  }
  async function shareIt() {
    setKeepError(null);
    setShared(null);
    try {
      await keep();
      const r = await share.mutateAsync({ creativeId, kind: "month", month });
      setShared(r.channel ? `Shared to #${r.channel}.` : "Shared to Slack.");
    } catch (e) {
      setKeepError(errorMessage(e, "Couldn't share it to Slack"));
    }
  }
  // Green where the month does well, amber where it falls short, grey for
  // what's simply observed or suggested.
  const sections: { title: string; items: string[]; tone: "ok" | "warn" | "info" }[] = review
    ? [
        { title: "Strategy carried", items: review.strategyCovered, tone: "ok" },
        { title: "Strategy missing", items: review.strategyMissing, tone: "warn" },
        { title: "Fits the brand", items: review.brandStrengths, tone: "ok" },
        { title: "Brand gaps", items: review.brandGaps, tone: "warn" },
        { title: "Mix and rhythm", items: review.mix, tone: "info" },
        { title: "Risks", items: review.risks, tone: "warn" },
        { title: "Suggestions for the rest of the month", items: review.suggestions, tone: "info" },
      ]
    : [];

  return (
    <Modal
      hideCloseButton
      size="lg"
      title={`Check the Month: ${monthLabel(month)}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
          <button type="button" className="btn primary" disabled={run.isPending || saved.isPending} onClick={runNow}>
            {run.isPending ? "Checking…" : review ? "Run Again" : "Check the Month"}
          </button>
        </>
      }
    >
      <div className="monthcheck" role="region" aria-label="Frank's review of the month" aria-busy={run.isPending}>
        {run.isPending ? (
          <CheckWait />
        ) : saved.isPending ? (
          <p className="msection-empty">Frank is working…</p>
        ) : run.isError ? (
          <p className="autherr"><AiErrorText text={errorMessage(run.error, "Couldn't check the month")} /></p>
        ) : saved.isError ? (
          <p className="autherr">{errorMessage(saved.error, "Couldn't load the last review")}</p>
        ) : review && row ? (
          <>
            <p className="monthcheck-meta">
              {row.post_count} {row.post_count === 1 ? "post" : "posts"} in {monthLabel(month)} ·{" "}
              {fresh ? "checked just now, not saved yet" : `saved ${new Date(row.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`}
            </p>
            {fresh && saved.data && (
              <p className="monthcheck-changed">
                Save keeps this review for your team, over the one saved{" "}
                {new Date(saved.data.updated_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}.
              </p>
            )}
            {changed && (
              <p className="monthcheck-changed">The month&rsquo;s posts have changed since. Run Again to check them as they are now.</p>
            )}
            <CheckKeep
              unsaved={!!fresh}
              saving={save.isPending}
              onSave={() => {
                setKeepError(null);
                keep().catch((e) => setKeepError(errorMessage(e, "Couldn't save the review")));
              }}
              onShare={() => void shareIt()}
              sharing={share.isPending}
              shared={shared}
              error={keepError}
              slack={slack}
              canShare
            />
            <div className={`checkfind ${review.verdict === "on_track" ? "ok" : "warn"}`}>
              <span className="dot" />
              <div>
                <b>{VERDICT_LABELS[review.verdict]}</b>
                <p>{review.summary}</p>
              </div>
            </div>
            {sections
              .filter((s) => s.items.length)
              .map((s) => (
                <section className="monthcheck-sec" key={s.title}>
                  <div className="msection-h">{s.title}</div>
                  {s.items.map((item, i) => (
                    <div className={`checkfind ${s.tone}`} key={i}>
                      <span className="dot" />
                      <div>
                        <p>{item}</p>
                      </div>
                    </div>
                  ))}
                </section>
              ))}
          </>
        ) : null}
      </div>
    </Modal>
  );
}

function CheckSection({
  kind,
  creativeId,
  onDraft,
  versionId,
  hasArtwork,
  hasText,
  agencyId,
  concept,
  copyText,
  referenceNotes,
  attachments,
  knowledgeLoading,
  projectId,
  copyVersionNo,
  videoKey,
}: {
  kind: CheckKind;
  creativeId: string;
  onDraft?: (message: string) => void;
  versionId: string | null;
  hasArtwork: boolean;
  hasText: boolean;
  agencyId: string | undefined;
  concept: string | null;
  copyText: string;
  referenceNotes: string[];
  attachments: CheckAttachmentRef[];
  knowledgeLoading: boolean;
  projectId?: string;
  copyVersionNo?: number | null;
  videoKey: string | null;
}) {
  if (kind === "creative" || kind === "design")
    return (
      <ArtworkCheck kind={kind} creativeId={creativeId} versionId={versionId} hasArtwork={hasArtwork} hasText={hasText} videoKey={videoKey} />
    );
  return (
    <LiveCheck
      kind={kind}
      creativeId={creativeId}
      onDraft={onDraft}
      agencyId={agencyId}
      concept={concept}
      copyText={copyText}
      referenceNotes={referenceNotes}
      attachments={attachments}
      knowledgeLoading={knowledgeLoading}
      projectId={projectId}
      copyVersionNo={copyVersionNo}
    />
  );
}


// <input type="date">/<input type="time"> need "YYYY-MM-DD"/"HH:MM" in the
// browser's own local time, not the ISO string's UTC digits — reading the
// UTC fields directly would silently shift a piece scheduled at, say,
// 11pm local into the next day for anyone west of it.

function isoToDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
function isoToTimeInput(iso: string | null): string {
  if (!iso) return "09:00";
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// The brief's fields as they'd be saved, each as text, to tell what's been
// changed and not saved yet (26 Dec 2026).
type BriefSnap = Record<"name" | "formats" | "team" | "slides" | "sizes" | "planned" | "due" | "publish", string>;
function briefSnap(f: {
  name: string;
  formats: string[];
  teamUserIds: string[];
  slideCount: number | null;
  sizes: FormatSizes;
  date: string;
  time: string;
  dueOn: string;
  publishOn: string;
}): BriefSnap {
  const frames = frameLimits(f.formats);
  return {
    name: f.name.trim(),
    formats: f.formats.join(","),
    team: f.teamUserIds.join(","),
    slides: frames ? String(Math.min(Math.max(f.slideCount ?? frames.min, frames.min), frames.max)) : "",
    sizes: Object.entries(f.sizes)
      .filter(([id]) => f.formats.includes(id))
      .map(([id, size]) => `${id}:${JSON.stringify(size)}`)
      .sort()
      .join(","),
    planned: f.date ? `${f.date}T${f.time || "09:00"}` : "",
    due: f.dueOn,
    publish: f.publishOn,
  };
}
// The same moment, however each is written ("Z" or "+00:00").
const sameMoment = (a: string | null | undefined, b: string | null | undefined) =>
  (a ? new Date(a).getTime() : null) === (b ? new Date(b).getTime() : null);
// A project field's value, for comparing: empty, unticked and never set
// are the same.
const cxText = (v: unknown) => JSON.stringify(v === undefined || v === "" || v === false ? null : v);

// What someone else changed in the brief, against the post as this window
// opened it (phase82), in words: "Concept", "Live date: 14 Nov".
function briefChanges(
  opened: CreativeRow,
  theirs: PostChangedError["theirs"],
  team: { user_id: string; user: { name: string } | null }[] | undefined,
): string[] {
  const out: string[] = [];
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  const who = (id: string | null) => (id ? (team?.find((m) => m.user_id === id)?.user?.name ?? "someone") : "no one");
  const whoAll = (ids: string[]) => (ids.length ? ids.map(who).join(", ") : "no one");
  const day = (iso: string | null) =>
    iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "none";
  if (opened.name !== theirs.name) out.push(`Name: ${theirs.name}`);
  if (!same(postFormats(opened), theirs.formats)) out.push("Formats");
  if (!same(opened.team_user_ids ?? [], theirs.teamUserIds)) out.push(`Team: ${whoAll(theirs.teamUserIds)}`);
  if ((opened.concept ?? "") !== theirs.concept) out.push("Concept");
  if (!same(opened.reference_urls ?? [], theirs.referenceUrls)) out.push("References");
  if ((opened.slide_count ?? null) !== storedSlideCount(theirs.slideCount)) out.push(`Slides: ${theirs.slideCount ?? "none"}`);
  if (!same(opened.sizes ?? {}, theirs.sizes)) out.push("Sizes");
  if (!sameMoment(opened.scheduled_at, theirs.scheduledAt)) out.push(`Planned Date: ${day(theirs.scheduledAt)}`);
  if ((opened.destination ?? null) !== theirs.destination) out.push("Where it goes");
  if ((opened.due_on ?? null) !== theirs.dueOn) out.push(`Due: ${day(theirs.dueOn)}`);
  if ((opened.publish_on ?? null) !== theirs.publishOn) out.push(`Planned Date: ${day(theirs.publishOn)}`);
  return out;
}

export function CreativeModal(props: CreativeModalProps) {
  const { onClose } = props;
  const isCreate = props.mode === "create";

  const { data: agency } = useMyAgency();
  const agencyId = isCreate ? agency?.agencyId : props.creative.agency_id;
  const clientId = isCreate ? props.clientId : props.creative.projects?.client_id;
  const projectId = isCreate ? props.projectId : props.creative.project_id;
  const setLanguage = useSetCreativeLanguage(projectId);
  const saveCollection = useSetCollection(projectId);
  const setVariantCounts = useSetCreativeVariantCounts(projectId);

  const { data: teamMembers } = useTeamMembers(agency?.agencyId);
  const { data: customColumns } = useCustomColumns(projectId);
  const createCreative = useCreateCreative(projectId);

  // Once a fresh brief is created, its id lives here — unlocks the Upload
  // & Copy tab without needing to close and reopen this window (Tab 1
  // then shows what it just created, same fields, no longer blank), and
  // lets every further Save click amend that same row instead of
  // creating another one (see handleSaveBrief below).
  const [createdCreativeId, setCreatedCreativeId] = useState<string | null>(null);

  // Full history, newest first. Needed by both tabs: Brief's own Text on
  // Image field carries over from the latest copy version. In create mode
  // there's no parent to pass them, so once the brief exists they're read
  // here — otherwise a version saved in this same window never counted as
  // saved, and Save and Close stayed disabled after saving copy.
  const { data: createdCopyVersions } = useCopyVersions(isCreate ? (createdCreativeId ?? "") : "");
  const { data: createdCreativeVersions } = useCreativeVersions(isCreate ? (createdCreativeId ?? "") : "");
  const copyVersions = isCreate ? (createdCopyVersions ?? []) : props.copyVersions;
  const creativeVersions = isCreate ? (createdCreativeVersions ?? []) : props.creativeVersions;
  const latestCopyVersion = copyVersions[0] ?? null;
  // What saving copy right now would create — shown on both the inline
  // Save Copy button and the footer's own Save button whenever this
  // format has copy fields, so either one always names the version it's
  // about to add rather than a generic "Save".
  const nextCopyVersionNo = (latestCopyVersion?.version_no ?? 0) + 1;
  const latestCreativeVersionNo = creativeVersions[0]?.version_no ?? 0;
  // The latest artwork when it's one video, whose frames the artwork checks
  // read (3 Dec 2026).
  const latestSlides = versionSlides(creativeVersions[0]);
  const singleVideoKey =
    latestSlides.length === 1 && latestSlides[0].asset.mime_type.startsWith("video/") ? latestSlides[0].asset.storage_key : null;
  const nextCreativeVersionNo = latestCreativeVersionNo + 1;

  // ---- Brief tab state ----------------------------------------------
  const [name, setName] = useState(isCreate ? "" : props.creative.name);
  // Every format the post goes out as; the first is the main one.
  const [formats, setFormats] = useState<string[]>(
    // A new post starts with none (direct instruction): chosen, not assumed.
    isCreate ? [] : postFormats(props.creative),
  );
  const format = formats[0];
  // A size for each format, where not its default (phase139).
  const [sizes, setSizes] = useState<FormatSizes>(isCreate ? {} : (props.creative.sizes ?? {}));
  // Only the chosen formats' sizes are kept.
  const keptSizes: FormatSizes = Object.fromEntries(Object.entries(sizes).filter(([fid]) => formats.includes(fid)));
  // Carousels (phase31) and stories (direct instruction): a count appears
  // when any chosen format is one, Slides from 2 or Stories from 1, capped
  // at the tightest of their limits. Each then has its own upload and Text
  // on Image field. Unchosen, it starts at the least.
  const frames = frameLimits(formats);
  const [slideCountChoice, setSlideCountChoice] = useState<number | null>(
    isCreate ? null : (props.creative.slide_count ?? null),
  );
  const slideCount = frames ? Math.min(Math.max(slideCountChoice ?? frames.min, frames.min), frames.max) : null;
  // Every format words only (LinkedIn Text Post, SMS…): no Creative, no
  // Text on Image (direct instruction).
  const textPost = wordsOnly(formats);
  const frameNoun = frames?.noun ?? "Slide";
  // Brief-time warning (docs/frank-data-intelligence.pdf, "Where it
  // surfaces — At the brief") — only meaningful while still choosing a
  // format for a new brief; an existing creative's format is fixed, so
  // there's nothing to warn about changing.
  const { data: repeatIssue } = useRepeatIssueCount(isCreate ? clientId : undefined, isCreate ? format : undefined);
  const [teamUserIds, setTeamUserIds] = useState<string[]>(isCreate ? [] : (props.creative.team_user_ids ?? []));
  // Its language (phase187, decided directly: under Team). A post's saves
  // as it's picked, as the table's does; a new one's with the post.
  const [language, setLanguageState] = useState<string | null>(isCreate ? null : (props.creative.language ?? null));
  // A Meta ad's numbers of captions and headlines (phase224, decided
  // directly, 17 Dec 2026): chosen in its Brief, the Content tab asking for
  // that many.
  const [variantCounts, setVariantCountsState] = useState<VariantCounts>(
    isCreate ? NEW_POST_VARIANT_COUNTS : variantCountsOf(props.creative),
  );
  // Filled in by Frank from the copy (phase188) while the window's open:
  // shown here too, as the post's own changes. Set while rendering, React's
  // way to follow a prop.
  const savedLanguage = isCreate ? null : (props.creative.language ?? null);
  const [seenLanguage, setSeenLanguage] = useState(savedLanguage);
  if (savedLanguage !== seenLanguage) {
    setSeenLanguage(savedLanguage);
    setLanguageState(savedLanguage);
  }
  // Its collection (phase262, decided directly, 2 Jan 2027: optional, under
  // Language), saved as Language is, and followed the same way.
  const savedCollection = isCreate ? null : (props.creative.collection ?? null);
  const [collection, setCollection] = useState<Collection | null>(savedCollection);
  const collectionKey = savedCollection && `${savedCollection.id} ${savedCollection.name}`;
  const [seenCollection, setSeenCollection] = useState(collectionKey);
  if (collectionKey !== seenCollection) {
    setSeenCollection(collectionKey);
    setCollection(savedCollection);
  }
  // A new post's Team starts with whoever's ticked in the project's settings
  // (phase101, direct instruction), once both are known and only if it
  // hasn't been touched; anyone not yet joined or since removed is left out.
  const { data: projectRow } = useProject(projectId);
  // The project's type (phase196), for the fields it gave the project.
  const { data: projectTypes } = useProjectTypes();
  // Only the project's own team can be put on its posts (direct instruction).
  const { data: projectTeam } = useProjectTeam(projectId);
  // Each person's role on the project, after their name in Team (direct
  // instruction, 8 Dec 2026): set there, else their role type.
  const { data: projectRoles } = useProjectRoles(projectId);
  // Each person's team, to group the Team list by.
  const { data: roleParts } = useProjectRoleParts(projectId);
  const [teamPrefilled, setTeamPrefilled] = useState(!isCreate);
  if (!teamPrefilled && projectRow && teamMembers && projectTeam) {
    setTeamPrefilled(true);
    const active = new Set(
      teamMembers.filter((m) => m.accepted_at && !m.removed_at && projectTeam.includes(m.user_id)).map((m) => m.user_id),
    );
    const defaults = (projectRow.default_team_user_ids ?? []).filter((id) => active.has(id));
    if (defaults.length && teamUserIds.length === 0) setTeamUserIds(defaults);
  }
  const [date, setDate] = useState(isCreate ? "" : isoToDateInput(props.creative.scheduled_at));
  const [time, setTime] = useState(isCreate ? "09:00" : isoToTimeInput(props.creative.scheduled_at));
  // Destination is no longer asked for (direct instruction); a post's own
  // is carried through unchanged when it's saved (and taken from someone
  // else's save with the rest of their brief).
  const [destination, setDestination] = useState(isCreate ? "" : (props.creative.destination ?? ""));
  const [dueOn, setDueOn] = useState(isCreate ? "" : (props.creative.due_on ?? ""));
  // An Other Content post's Planned Date, beside its Due Date (phase140).
  const [publishOn, setPublishOn] = useState(isCreate ? "" : (props.creative.publish_on ?? ""));
  const [concept, setConcept] = useState(isCreate ? "" : (props.creative.concept ?? ""));
  // The Concept as last saved with Save Concept, Save or Create Post; on
  // a new post, as locked in by Save Concept (direct instruction: nothing
  // is made until Create Post). Design with Frank waits for it.
  const [savedConcept, setSavedConcept] = useState<string | null>(isCreate ? null : (props.creative.concept ?? "").trim());
  const [conceptNote, setConceptNote] = useState<string | null>(null);
  const conceptReady = !!concept.trim() && savedConcept !== null && concept.trim() === savedConcept;
  // The references as last saved, for whether Save Concept, References and
  // Notes has anything of theirs to save.
  const [savedRefs, setSavedRefs] = useState<string[]>(isCreate ? [] : (props.creative.reference_urls ?? []));
  // Every reference link (phase58), at least one box to type into.
  const [referenceUrls, setReferenceUrls] = useState<string[]>(() => {
    const saved = isCreate ? [] : (props.creative.reference_urls ?? []);
    return saved.length ? saved : [""];
  });
  // Text on Image, one entry per slide: on the post itself, not a copy
  // version (phase57, direct instruction), with its own Save on the
  // Content tab. savedSlideText is what's on record, for "unsaved".
  const initialSlideText = isCreate ? [] : (props.creative.slide_text ?? []);
  const [slideText, setSlideText] = useState<string[]>(initialSlideText);
  const [savedSlideText, setSavedSlideText] = useState<string[]>(tidySlideText(initialSlideText));
  // A video post's VO script (phase88): on the post, with its own Save,
  // as Text on Image is.
  const initialVoiceover = isCreate ? "" : (props.creative.voiceover ?? "");
  const [voiceover, setVoiceover] = useState(initialVoiceover);
  const [savedVoiceover, setSavedVoiceover] = useState(initialVoiceover.trim());
  // The project's own fields (custom columns): on a new post kept until
  // it's made; on an existing one, its saved values, each saved again on
  // Save only if changed (phase96, direct instruction).
  type CxValue = string | number | boolean | string[] | null;
  const initialCx: Record<string, CxValue> = isCreate ? {} : ((props.creative.cx as Record<string, CxValue> | null) ?? {});
  const [cx, setCx] = useState<Record<string, CxValue>>(initialCx);
  const [savedCx, setSavedCx] = useState<Record<string, CxValue>>(initialCx);
  // Principles on an Other Content post, here since no table cell is
  // edited in place (direct instruction), saved to the cx key the table
  // reads.
  const savedTableFields = {
    principles: isCreate ? "" : String(props.creative.cx?.principles ?? ""),
  };
  const [principles, setPrinciples] = useState(savedTableFields.principles);
  const [savedFields, setSavedFields] = useState(savedTableFields);

  const [nameError, setNameError] = useState<string | null>(null);
  const [formatError, setFormatError] = useState<string | null>(null);
  // What was said (VoicePost), into the fields it covers; the rest stay as
  // they were, and nothing is saved until Create Post or Save.
  function applyVoice(f: VoicePostFields) {
    if (f.name) setName(f.name);
    if (f.formats) {
      setFormats(f.formats);
      setFormatError(null);
    }
    if (f.slideCount) setSlideCountChoice(f.slideCount);
    if (f.date) setDate(f.date);
    if (f.time) setTime(f.time);
    if (f.dueOn) setDueOn(f.dueOn);
    if (f.concept) setConcept(f.concept);
    if (f.referenceUrls) setReferenceUrls(f.referenceUrls);
    if (f.teamUserIds) {
      setTeamPrefilled(true);
      setTeamUserIds(f.teamUserIds);
    }
  }

  // Save reads "Saved" for a moment after a save (never for the first,
  // "Create Post").
  const [showSaved, setShowSaved] = useState(false);
  const savedNoteTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (savedNoteTimeout.current) clearTimeout(savedNoteTimeout.current);
  }, []);

  const creativeId = isCreate ? createdCreativeId : props.creative.id;

  const updateBrief = useUpdateBrief(creativeId ?? "");
  // When the post last changed as this window opened it (phase82, direct
  // instruction): a save goes through only if nobody has changed it since.
  const [briefBase, setBriefBase] = useState<string | null>(isCreate ? null : (props.creative.updated_at ?? null));
  // Someone else's change found on saving: who, when, and their brief.
  const [conflict, setConflict] = useState<PostChangedError | null>(null);
  // Check VO and Text on Image's window (direct instruction).
  const [voCheckOpen, setVoCheckOpen] = useState(false);
  // Check the Month's window (phase173): the month this post goes live in
  // (this month, for one with no date yet), as it's saved.
  const [monthCheckOpen, setMonthCheckOpen] = useState(!isCreate && props.openCheck?.kind === "month");
  const checkMonth = isCreate
    ? null
    : (props.openCheck?.kind === "month" && props.openCheck.month) || monthOf(props.creative.scheduled_at ?? goLiveDay(props.creative) ?? new Date());
  // Check Brand's saved check, brought into view (Share to Slack's link).
  const brandCheckRef = useRef<HTMLDivElement>(null);
  const openBrand = !isCreate && props.openCheck?.kind === "brand";
  useEffect(() => {
    if (!openBrand) return;
    const t = setTimeout(() => brandCheckRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }), 300);
    return () => clearTimeout(t);
  }, [openBrand]);
  // The brief as this window last knew it on record: as opened, then as
  // saved or taken from someone else. Not the live post (the page refreshes
  // that as others save), or someone's change would look like nothing
  // changed and be saved over.
  const [opened, setOpened] = useState<CreativeRow | null>(isCreate ? null : props.creative);
  function knowBrief(f: BriefFields) {
    setOpened((o) =>
      o
        ? {
            ...o,
            name: f.name,
            format: f.formats[0],
            formats: f.formats,
            team_user_ids: f.teamUserIds,
            lead_user_id: f.teamUserIds[0] ?? null,
            concept: f.concept || null,
            reference_urls: f.referenceUrls,
            slide_count: storedSlideCount(f.slideCount),
            sizes: f.sizes,
            scheduled_at: f.scheduledAt,
            destination: f.destination,
            due_on: f.dueOn,
            publish_on: f.publishOn,
          }
        : o,
    );
  }
  const updateCx = useUpdateCreativeCx(projectId);
  const delivery = isCreate ? props.delivery : (props.creative.projects?.delivery ?? "scheduled");
  // A Project's are assets, a Content Planner's posts (direct instruction).
  const word = itemWord(delivery);
  // The project's own names for its name and copy columns, where renamed
  // (a Paid Campaign planner's Ad Name and Ad Copy, decided directly 4 Dec
  // 2026), so the window says what the table does.
  const nameLabel = projectRow?.column_labels?.creative ?? `${word.one} Name`;
  const copyHeading = projectRow?.column_labels?.postCopy ?? "Copy";
  // The fields a project's type gave it (Paid Campaign's Product to
  // Headline, decided directly 4 Dec 2026; any type's since phase196) are
  // part of its Details, after the name; a column added later stays under
  // Other Fields. Both in the project's table order (decided directly, 6
  // Dec 2026), any not in it after, as made.
  const projectType = projectTypes?.find((t) => t.delivery === delivery && t.name === projectRow?.type);
  // A Review type's work is made elsewhere (decided directly, 19 Dec 2026):
  // no Production tab or creative checks, a new item In Production, and the
  // Brief's Concept and Design folded away until opened.
  const review = delivery === "continuous" && typeWorkflow(projectType?.columns) === "review";
  const [openFolds, setOpenFolds] = useState<Set<string>>(() => new Set());
  const folded = (section: string) => review && !openFolds.has(section);
  const toggleFold = (section: string) =>
    setOpenFolds((prev) => {
      const next = new Set(prev);
      if (next.has(section)) next.delete(section);
      else next.add(section);
      return next;
    });
  const openFold = (section: string) => setOpenFolds((prev) => new Set(prev).add(section));
  const tableOrder = projectRow?.default_column_order ?? [];
  // A column the project's table shows (in its order, not hidden): its
  // greyed place in the window when the format has no such field (direct
  // instruction, 9 Dec 2026), and only then (19 Dec 2026: none for a web
  // page's window, whose table has no such column).
  const fieldless = columnsWithoutField(projectType?.columns, formats);
  const tableShows = (key: string) => !fieldless.has(key) && tableOrder.includes(key) && !(projectRow?.default_hidden_columns ?? []).includes(key);
  // How many captions and headlines (phase224): for a Meta ad, and from
  // the start in a planner with Caption and Headline columns (a Paid
  // Campaign's), before a format's picked (reported directly, 17 Dec 2026:
  // a new ad had none).
  const variantCountsShown =
    hasCopyVariants(formats) || (formats.length === 0 && tableOrder.some((k) => k === "captionA" || k === "headlineA"));
  const at = (id: string) => {
    const i = tableOrder.indexOf(`cx:${id}`);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const inTableOrder = [...(customColumns ?? [])].sort((a, b) => at(a.id) - at(b.id));
  // Where each shows (phase206, decided directly 9 Dec 2026): placed on
  // the project, else by its type, else as before. While the post's being
  // made only the Brief is open, so one placed on another tab waits under
  // Other Fields.
  const placedIn = (c: (typeof inTableOrder)[number]) => {
    const section = fieldSectionOf(c, projectType?.columns?.added);
    // A Review type has no Production tab: one placed there goes here too.
    if (review && section === "production") return "other";
    return !creativeId && fieldSectionTab(section) !== "brief" ? "other" : section;
  };
  const fieldsIn = (section: FieldSection) => inTableOrder.filter((c) => placedIn(c) === section);
  const ownFields = fieldsIn("details");
  const otherFields = fieldsIn("other");
  // The project's own fields, each its own write as from the table, with
  // the footer's Save on any tab.
  // Its Live Date (phase208): the post's one live date, entered by the
  // team. One Frank found on Instagram shows, not to be changed.
  const { data: liveRow } = usePostLiveDate(creativeId);
  const setLive = useSetPostLiveDate();
  const savedLive = liveRow ? liveRow.live_at.slice(0, 10) : "";
  const [liveEdit, setLiveEdit] = useState<string | null>(null);
  const liveOn = liveEdit ?? savedLive;
  // On every Content Planner post, as the column can be on any planner's
  // table (the window and the table always match).
  const hasLiveColumn = !isCreate;
  async function saveLiveIfChanged() {
    if (!creativeId || liveEdit === null || liveEdit === savedLive || liveRow?.source === "instagram") return;
    await setLive.mutateAsync({ creativeId, on: liveEdit || null });
    setLiveEdit(null);
  }
  async function saveCxIfChanged() {
    if (!creativeId || !customColumns?.length) return;
    for (const col of customColumns) {
      const value = cx[col.key] ?? null;
      if (cxText(value) !== cxText(savedCx[col.key])) await updateCx.mutateAsync({ creativeId, key: col.key, value });
    }
    setSavedCx(cx);
  }
  // Each as a field, its name over it.
  const cxFields = (cols: typeof inTableOrder) =>
    cols.map((col) => (
      <div className="field" key={col.id} data-cx={col.key}>
        <label>
          {col.label}
          {columnHint(col.key, projectType?.columns?.added) && " "}
          {columnHint(col.key, projectType?.columns?.added) && <span className="hint">({columnHint(col.key, projectType?.columns?.added)})</span>}
        </label>
        <CxCell column={col} value={cx[col.key] ?? null} onSave={(value) => setCx((prev) => ({ ...prev, [col.key]: value }))} />
      </div>
    ));
  // A project field's tab, for opening the window at it from the table.
  const tabOf = (t: FocusTarget): Tab => {
    if (!t.startsWith("cx:")) return focusOf(t).tab;
    const col = inTableOrder.find((c) => c.key === t.slice(3));
    return col ? (fieldSectionTab(placedIn(col)) as Tab) : "brief";
  };

  const initialFocus = isCreate ? undefined : props.initialFocus;
  const [pickedTab, setActiveTab] = useState<Tab>(
    isCreate ? "brief" : initialFocus ? tabOf(initialFocus) : (props.initialTab ?? "upload"),
  );
  // A Review type has no Production tab (19 Dec 2026): never shown it,
  // however the window was opened or moved there.
  const activeTab: Tab = review && pickedTab === "production" ? "upload" : pickedTab;
  // Once, as it opens: the cursor in the field asked for, scrolled to.
  // A field shown once something's loaded (Live Date, by its project's
  // columns) is waited for, up to a second.
  useEffect(() => {
    if (!initialFocus) return;
    let tries = 0;
    let t: ReturnType<typeof setTimeout>;
    const find = () => {
      const el = document.querySelector<HTMLElement>(focusOf(initialFocus).selector);
      if (el) {
        el.scrollIntoView({ block: "center" });
        el.focus();
      } else if (++tries < 20) t = setTimeout(find, 50);
    };
    t = setTimeout(find, 50);
    return () => clearTimeout(t);
  }, [initialFocus]);

  // The format and slide count as last saved — what the artwork was made
  // for — to tell whether a change means it no longer fits.
  const [savedBrief, setSavedBrief] = useState<{ formats: string[]; slideCount: number | null } | null>(
    isCreate ? null : { formats: postFormats(props.creative), slideCount: props.creative.slide_count ?? null },
  );
  // The brief as last saved, against what's in the boxes now: the footer's
  // Save on any tab saves it, and Cancel names what would be lost.
  const briefNow = briefSnap({ name, formats, teamUserIds, slideCount, sizes, date, time, dueOn, publishOn });
  const [savedSnap, setSavedSnap] = useState<BriefSnap | null>(isCreate ? null : briefNow);
  // Set while the "remove uploaded creatives?" warning is open.
  const [formatWarning, setFormatWarning] = useState<string[] | null>(null);
  const clearArtwork = useClearArtwork(creativeId ?? "");

  async function handleSaveBrief({
    artworkCleared = false,
    overBase,
    holdSlides = false,
  }: { artworkCleared?: boolean; overBase?: string; holdSlides?: boolean } = {}): Promise<boolean> {
    // Whether the brief was saved (a PDF's new slide count, handleSaveCarousel).
    // A format can wait (phase114, direct instruction): ideas and concepts
    // are made without one, and the table offers Add Format.
    setFormatError(null);
    if (!name.trim()) {
      setNameError("Give the brief a name.");
      return false;
    }
    setNameError(null);
    // No date is fine: the post is an Idea until it has one (direct
    // instruction).

    const scheduledAt =
      delivery === "scheduled" && date ? new Date(`${date}T${time || "09:00"}:00`).toISOString() : null;

    // Only the very first save creates the row — `isCreate` alone stays
    // true for as long as this modal is open (it's fixed at mount from
    // props.mode), so without the `!creativeId` guard every further click
    // of what's now Save inserted another creatives
    // row rather than amending the one just made.
    if (isCreate && !creativeId) {
      const newId = await createCreative.mutateAsync({
        name: name.trim(),
        formats,
        teamUserIds,
        language,
        collectionId: collection?.id ?? null,
        captionCount: variantCounts.captions,
        headlineCount: variantCounts.headlines,
        concept,
        referenceUrls: tidyReferences(referenceUrls),
        slideCount,
        sizes: keptSizes,
        cx: {
          ...cx,
          ...(delivery === "continuous" && principles.trim() ? { principles: principles.trim() } : {}),
        },
        scheduledAt,
        destination: delivery === "continuous" ? destination.trim() || null : null,
        dueOn: delivery === "continuous" ? dueOn || null : null,
        publishOn: delivery === "continuous" ? publishOn || null : null,
      });
      setCreatedCreativeId(newId);
      setSavedBrief({ formats, slideCount });
      setSavedSnap(briefNow);
      setSavedCx(cx);
      // Known from here on, as one opened from the table is, so someone
      // else's change to it is caught and shown too.
      setOpened({
        name: name.trim(),
        format: formats[0] ?? null,
        formats,
        team_user_ids: teamUserIds,
        concept: concept.trim() || null,
        reference_urls: tidyReferences(referenceUrls),
        slide_count: storedSlideCount(slideCount),
        sizes: keptSizes,
        scheduled_at: scheduledAt,
        destination: delivery === "continuous" ? destination.trim() || null : null,
        due_on: delivery === "continuous" ? dueOn || null : null,
        publish_on: delivery === "continuous" ? publishOn || null : null,
      } as unknown as CreativeRow);
      setSavedConcept(concept.trim());
      setSavedRefs(tidyReferences(referenceUrls));
      setConceptNote(null);
      // The new post's reference images, and any directions Design with
      // Frank wrote before it was made (phase111).
      try {
        let pastedKeys: string[] = [];
        if (pendingRefImages.length && agencyId) {
          pastedKeys = (await uploadReferenceImages(agencyId, newId, pendingRefImages)).map((r) => r.key);
          setPendingRefImages([]);
        }
        if (unsavedRuns.length) {
          await saveDirectionsForNewPost(newId, unsavedRuns, pastedKeys);
          setUnsavedRuns([]);
          await queryClient.invalidateQueries({ queryKey: ["design-directions", newId] });
        }
        // Notes for Designer, the team's own (phase112).
        if (!sameNotes(draftNotes, EMPTY_NOTES)) {
          setKnownNotes(await saveNotes.mutateAsync({ creativeId: newId, notes: draftNotes, known: NO_NOTES, mode: "new" }));
        }
      } catch (e) {
        setRefSaveError(errorMessage(e, `The ${word.lower} was made, but its reference images, Notes for Designer or directions couldn't be saved`));
      }
      setSavedFields({ principles: principles.trim() });
      props.onCreated?.(scheduledAt, delivery === "continuous" ? dueOn || null : null);
      // On to Production, for the Text on Image before the artwork
      // (direct instruction; it went straight to Content before); a Review
      // type, with no Production, on to Content for the page or email.
      setActiveTab(review ? "upload" : "production");
      return true;
    }

    // Artwork dropped in and not saved can bring its own slide count (a
    // PDF's pages): that's saved with the artwork, not before it.
    const slides = holdSlides && savedBrief ? savedBrief.slideCount : slideCount;

    // Per direct instruction, a format change the uploaded artwork no longer
    // fits (lib/format-change.ts) warns that it will all be removed, and
    // only goes ahead once that's confirmed (confirmFormatChange below).
    if (!artworkCleared && savedBrief && creativeVersions.some((v) => versionSlides(v).length > 0)) {
      const uploadedSlides = Math.max(0, ...versionSlides(creativeVersions[0]).map((s) => s.position));
      const reasons = artworkChangeReasons(savedBrief, { formats, slideCount: slides }, uploadedSlides);
      if (reasons.length) {
        setFormatWarning(reasons);
        return false;
      }
    }

    // Direct instruction: name/format/lead/schedule become editable after
    // creation too — a deliberate reversal of this modal's own original
    // scope (see hooks/use-update-brief.ts). Runs both for a real edit
    // and for the second-and-later save of a brief created this session.
    let savedAt: string;
    try {
      savedAt = await updateBrief.mutateAsync({
        name: name.trim(),
        formats,
        teamUserIds,
        concept,
        referenceUrls: tidyReferences(referenceUrls),
        slideCount: slides,
        sizes: keptSizes,
        scheduledAt,
        destination: delivery === "continuous" ? destination.trim() || null : null,
        dueOn: delivery === "continuous" ? dueOn || null : null,
        publishOn: delivery === "continuous" ? publishOn || null : null,
        expectedUpdatedAt: overBase ?? briefBase,
      });
    } catch (e) {
      // Someone else saved it while this was open: say so, and let them
      // choose (the window below), rather than undo their change.
      if (e instanceof PostChangedError) {
        // Changed, but nothing in the brief (a table column, the stage):
        // nothing of theirs to undo, so saved over it.
        if (opened && briefChanges(opened, e.theirs, teamMembers).length === 0) {
          return handleSaveBrief({ artworkCleared, holdSlides, overBase: e.theirs.updatedAt });
        }
        setConflict(e);
      }
      return false;
    }
    setBriefBase(savedAt);
    setSavedConcept(concept.trim());
    setSavedRefs(tidyReferences(referenceUrls));
    setConceptNote(null);
    knowBrief({
      name: name.trim(),
      formats,
      teamUserIds,
      concept,
      referenceUrls: tidyReferences(referenceUrls),
      slideCount: slides,
      sizes: keptSizes,
      scheduledAt,
      destination: delivery === "continuous" ? destination.trim() : null,
      dueOn: delivery === "continuous" ? dueOn || null : null,
      publishOn: delivery === "continuous" ? publishOn || null : null,
    });
    setConflict(null);
    setSavedBrief({ formats, slideCount: slides });
    setSavedSnap(holdSlides && savedSnap ? { ...briefNow, slides: savedSnap.slides } : briefNow);
    // Notes for Designer, its own atomic write (as the table's), only when
    // changed.
    if (creativeId) {
      const next = { principles: delivery === "continuous" ? principles.trim() : savedFields.principles };
      for (const key of ["principles"] as const) {
        if (next[key] !== savedFields[key]) {
          await updateCx.mutateAsync({ creativeId, key, value: next[key] || null });
        }
      }
      setSavedFields(next);
    }
    await saveRestIfChanged();
    return true;
  }

  // What saves apart from the brief, each only if changed: the project's
  // own fields, the Live Date and the two links. Then the footer's "Saved".
  async function saveRestIfChanged() {
    await saveCxIfChanged();
    await saveLiveIfChanged();
    await saveAssetIfChanged();
    if (isVideo) await saveThumbLinkIfChanged();
    if (savedNoteTimeout.current) clearTimeout(savedNoteTimeout.current);
    setShowSaved(true);
    savedNoteTimeout.current = setTimeout(() => setShowSaved(false), 3000);
  }

  async function confirmFormatChange() {
    try {
      await clearArtwork.mutateAsync();
    } catch {
      return; // Shown in the warning itself.
    }
    setFormatWarning(null);
    setShownCreative(null);
    await handleSaveBrief({ artworkCleared: true });
  }

  const briefSaving = isCreate
    ? createCreative.isPending
    : updateBrief.isPending || updateCx.isPending;
  const briefError = isCreate
    ? createCreative.error
    : (updateBrief.error instanceof PostChangedError ? null : updateBrief.error) || updateCx.error;

  // Their changes into the boxes, the rest of yours kept, and this window
  // now starts from their version: only what they changed is taken.
  function keepTheirs(c: PostChangedError) {
    const t = c.theirs;
    const o = opened;
    if (!o) return;
    const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
    if (o.name !== t.name) setName(t.name);
    if (!same(postFormats(o), t.formats)) setFormats(t.formats);
    if (!same(o.team_user_ids ?? [], t.teamUserIds)) setTeamUserIds(t.teamUserIds);
    if ((o.concept ?? "") !== t.concept) setConcept(t.concept);
    if (!same(o.reference_urls ?? [], t.referenceUrls)) setReferenceUrls(t.referenceUrls.length ? t.referenceUrls : [""]);
    if ((o.slide_count ?? null) !== t.slideCount && t.slideCount) setSlideCountChoice(t.slideCount);
    if (!same(o.sizes ?? {}, t.sizes)) setSizes(t.sizes);
    if (!sameMoment(o.scheduled_at, t.scheduledAt)) {
      setDate(isoToDateInput(t.scheduledAt));
      setTime(isoToTimeInput(t.scheduledAt));
    }
    if ((o.destination ?? null) !== t.destination) setDestination(t.destination ?? "");
    if ((o.due_on ?? null) !== t.dueOn) setDueOn(t.dueOn ?? "");
    if ((o.publish_on ?? null) !== t.publishOn) setPublishOn(t.publishOn ?? "");
    setBriefBase(t.updatedAt);
    knowBrief(t);
    setConflict(null);
    updateBrief.reset();
    setSavedBrief({ formats: t.formats, slideCount: t.slideCount });
    setSavedConcept(t.concept.trim());
    setSavedRefs(t.referenceUrls);
    setSavedSnap(
      briefSnap({
        ...t,
        date: isoToDateInput(t.scheduledAt),
        time: isoToTimeInput(t.scheduledAt),
        dueOn: t.dueOn ?? "",
        publishOn: t.publishOn ?? "",
      }),
    );
  }

  // ---- Content tab state ---------------------------------------

  // An at-a-glance signal of what's actually there yet, not just which tab
  // is active — carried by the tab label's own weight/colour now (bold +
  // ink once populated), not a separate dot. Brief counts as populated
  // once a real creative row exists (there's something to show, even
  // blank); Content counts once either side of it has real content.
  const briefPopulated = !!creativeId;
  const uploadPopulated = latestCreativeVersionNo > 0 || !!latestCopyVersion;
  const productionPopulated =
    !!(isCreate ? null : props.creative.slide_text)?.some((t) => t.trim()) ||
    !!(isCreate ? null : props.creative.voiceover)?.trim() ||
    !!(isCreate ? null : props.creative.thumbnail_text)?.trim();

  const [fileError, setFileError] = useState<string | null>(null);
  const [copySaveNote, setCopySaveNote] = useState<string | null>(null);
  const [creativeSaveNote, setCreativeSaveNote] = useState<string | null>(null);

  // The editable draft always builds on the latest copy version.
  const [draftFields, setDraftFields] = useState<Record<string, string>>(latestCopyVersion?.fields ?? {});
  // Opened before the post's copy had loaded (a quick click, a slow
  // connection): it fills in once it arrives, as long as nothing's been
  // typed, rather than staying empty for a save to empty it.
  const [draftFrom, setDraftFrom] = useState<string | null>(latestCopyVersion?.id ?? null);
  if (!draftFrom && latestCopyVersion && Object.values(draftFields).every((v) => !v?.trim())) {
    setDraftFrom(latestCopyVersion.id);
    setDraftFields(latestCopyVersion.fields ?? {});
  }

  // Version tabs for the copy: older versions open read only; the latest is
  // where new work happens. A tab whose version has just been deleted falls
  // back to the latest rather than pointing at nothing. (The artwork's
  // versions are a row of cards, VersionStrip.)
  const [viewingCopyVersionNo, setViewingCopyVersionNo] = useState(latestCopyVersion?.version_no ?? 0);
  const viewedCopyVersion = copyVersions.find((v) => v.version_no === viewingCopyVersionNo) ?? latestCopyVersion;
  const isViewingLatestCopy = !viewedCopyVersion || viewedCopyVersion.id === latestCopyVersion?.id;

  // Delete Version (phase30): only a version with no comments on it.
  const deleteVersion = useDeletePostVersion(creativeId ?? "");
  const { data: postComments } = useComments(creativeId ?? "");
  // Comments on the latest copy version: with any, changes go in a new
  // version (phase113).
  const latestCopyCommentCount = latestCopyVersion
    ? (postComments ?? []).filter((c) => c.copy_version_id === latestCopyVersion.id).length
    : 0;
  const [deleteTarget, setDeleteTarget] = useState<{ kind: "creative" | "copy"; id: string; versionNo: number } | null>(
    null,
  );
  const deleteTargetComments = deleteTarget
    ? (postComments ?? []).filter((c) =>
        deleteTarget.kind === "creative" ? c.creative_version_id === deleteTarget.id : c.copy_version_id === deleteTarget.id,
      ).length
    : 0;

  async function confirmDeleteVersion() {
    if (!deleteTarget) return;
    const { kind, id } = deleteTarget;
    await deleteVersion.mutateAsync({ kind, versionId: id });
    if (kind === "copy") {
      const remaining = copyVersions.filter((v) => v.id !== id);
      // Deleting the latest: the draft goes back to building on the one
      // before it, rather than carrying the deleted text as unsaved edits.
      if (id === latestCopyVersion?.id) {
        setDraftFields(remaining[0]?.fields ?? {});
        setCopySaveNote(null);
      }
      setViewingCopyVersionNo(remaining[0]?.version_no ?? 0);
    } else {
      setCreativeSaveNote(null);
      setShownCreative(null);
    }
    setDeleteTarget(null);
  }

  // "Write with Claude" (phase52), over this window.
  const [chatScope, setChatScope] = useState<CopyChatScope | null>(null);
  // What Draft with Frank opens with, from a check's Draft With Frank.
  const [chatStart, setChatStart] = useState<string | null>(null);
  // Design with Frank (phase110), and what Notes for Designer held before
  // a direction went in, so pressing Added puts it back.
  const [designOpen, setDesignOpen] = useState(false);
  // Directions Design with Frank wrote for a post not yet made, newest
  // first, kept here until Create Post saves them with it.
  const [unsavedRuns, setUnsavedRuns] = useState<DesignDirectionRow[]>([]);
  const queryClient = useQueryClient();
  const saveConcept = useSaveConcept(creativeId ?? "");
  // Save Concept and Notes (direct instruction, as Save Content): on a
  // saved post, the Concept and Notes for Designer; on a new one, the
  // Concept locked in for Design with Frank, both saved by Create Post.
  async function handleSaveConcept() {
    const text = concept.trim();
    if (!text) return;
    if (!creativeId) {
      setSavedConcept(text);
      setConceptNote(`Saved. Create ${word.one} adds it to the ${word.lower}.`);
      return;
    }
    try {
      if (text !== savedConcept) {
        // The References as saved: they save on their own (under Design).
        const at = await saveConcept.mutateAsync({ concept: text, referenceUrls: savedRefs, expectedUpdatedAt: briefBase });
        setBriefBase(at);
        setOpened((o) => (o ? { ...o, concept: text } : o));
        setSavedConcept(text);
      }
      setConceptNote("Saved.");
    } catch {
      // Shown under the button, or under the notes.
    }
  }

  // The References on their own (direct instruction: under Notes for
  // Designer), the Concept kept as saved.
  const [refsNote, setRefsNote] = useState<string | null>(null);
  async function handleSaveReferences() {
    if (!creativeId) return;
    const refs = tidyReferences(referenceUrls);
    try {
      const at = await saveConcept.mutateAsync({
        concept: savedConcept ?? opened?.concept ?? "",
        referenceUrls: refs,
        expectedUpdatedAt: briefBase,
      });
      setBriefBase(at);
      setOpened((o) => (o ? { ...o, reference_urls: refs } : o));
      setSavedRefs(refs);
      setRefsNote("Saved.");
    } catch {
      // Shown under the Concept's button.
    }
  }
  const [notesBefore, setNotesBefore] = useState<{ overall: string; slides: string[] } | null>(null);
  // Notes for Designer (phase112, direct instruction): the team's own,
  // overall and one per image, from their own table. What's shown is the
  // window's own text once changed, else what's saved; `known` is what
  // the window first loaded (or last saved), to catch someone else's save.
  // Kept as versions (phase117): the latest is edited, earlier ones read.
  const { data: noteVersions } = useDesignerNoteVersions(creativeId);
  const latestNotes = noteVersions?.length ? noteVersions[noteVersions.length - 1] : null;
  const savedNotes: DesignerNotes | undefined = noteVersions
    ? latestNotes
      ? { overall: latestNotes.overall, slides: latestNotes.slides }
      : EMPTY_NOTES
    : undefined;
  const [overallDraft, setOverallDraft] = useState<string | null>(null);
  const [slideNotesDraft, setSlideNotesDraft] = useState<string[] | null>(null);
  const [knownNotes, setKnownNotes] = useState<KnownNotes | null>(null);
  useEffect(() => {
    if (noteVersions && !knownNotes) setKnownNotes(knownFrom(latestNotes));
  }, [noteVersions, latestNotes, knownNotes]);
  // Which version is in view (null: the latest), whether the notes are
  // being typed in (else shown with their headings, NotesText).
  const [viewingNotesNo, setViewingNotesNo] = useState<number | null>(null);
  const [notesEditing, setNotesEditing] = useState(false);
  const [notesSaveNote, setNotesSaveNote] = useState<string | null>(null);
  const designerNotes = overallDraft ?? savedNotes?.overall ?? "";
  const slideNotes = slideNotesDraft ?? savedNotes?.slides ?? [];
  const setDesignerNotes = setOverallDraft;
  const setSlideNotes = (next: string[]) => setSlideNotesDraft(next);
  const saveNotes = useSaveDesignerNotes(projectId);
  // Reference images (phase111): a new post's wait here until it's made;
  // what's pasted into a link box is handed to ReferenceImages.
  const [pendingRefImages, setPendingRefImages] = useState<File[]>([]);
  const [refSaveError, setRefSaveError] = useState<string | null>(null);
  const [pastedRefImages, setPastedRefImages] = useState<{ files: File[]; at: number } | null>(null);
  // What each field held before a Draft with Frank suggestion went in, so
  // Added pressed again puts it back, even after the chat window was
  // closed and opened again.
  const [chatBefore, setChatBefore] = useState<Record<string, Record<string, string>>>({});

  // Where a save has got to (compressing a video, uploading), shown by the
  // uploader under the artwork.
  const [uploadProgress, setUploadProgress] = useState<UploadProgress | null>(null);
  const uploadCarousel = useUploadCarouselVersion(creativeId ?? "", agencyId ?? "", latestCreativeVersionNo, setUploadProgress);
  const savingLabel = "Saving…";
  const [carouselPending, setCarouselPending] = useState(false);
  const [thumbnailPending, setThumbnailPending] = useState(false);
  // What's under the versions' row (VersionStrip): a version clicked, a
  // carousel's new slots (its default), or nothing.
  const [pickedCreative, setShownCreative] = useState<ShownVersion>(null);
  const shownCreative: ShownVersion = pickedCreative ?? ((slideCount ?? 1) > 1 ? "new" : null);

  // A carousel's whole set of slides, saved as the next version.
  async function handleSaveCarousel(slides: SlideSource[]) {
    const targetVersionNo = nextCreativeVersionNo;
    setCreativeSaveNote(null);
    // A PDF set the slide count to its pages (CarouselSlots): the post's
    // count is saved first, so the version and the post agree. Its other
    // slides are kept in their versions, so nothing to warn about.
    if (savedBrief && slideCount !== savedBrief.slideCount) {
      if (!(await handleSaveBrief({ artworkCleared: true }))) {
        setFileError("The new slide count couldn't be saved, so the slides weren't either. Check the Brief tab, then save again.");
        return;
      }
    }
    try {
      const versionId = await uploadCarousel.mutateAsync(slides);
      if (!isCreate) props.onCreativeVersionCreated(versionId);
      setCreativeSaveNote(`Saved as version ${targetVersionNo}.`);
      setShownCreative(null);
    } catch {
      // Surfaced via uploadCarousel.error / uploadError below.
    } finally {
      setUploadProgress(null);
    }
  }
  const saveCopy = useSaveCopyFields(creativeId ?? "");
  // The final asset's link (phase126): the team's only, one a post. The
  // draft is null until typed in, the saved link showing till then.
  const { data: assetLink } = useAssetLink(creativeId ?? undefined, !!creativeId);
  const saveAsset = useSaveAssetLink(creativeId ?? "");
  const [assetDraft, setAssetDraft] = useState<string | null>(null);
  const [assetNote, setAssetNote] = useState<string | null>(null);
  const assetValue = assetDraft ?? assetLink ?? "";
  const assetValid = !assetValue.trim() || /^https?:\/\//i.test(assetValue.trim());
  const pendingAsset = assetDraft !== null && assetDraft.trim() !== (assetLink ?? "");
  async function saveAssetIfChanged() {
    if (!pendingAsset || !assetValid) return;
    await saveAsset.mutateAsync(assetValue);
    setAssetDraft(null);
    setAssetNote(assetValue.trim() ? "Link saved." : "Link removed.");
  }
  // The final thumbnail's link (phase198, decided directly 7 Dec 2026), a
  // video post's, the same way.
  const { data: thumbLink } = useAssetLink(creativeId ?? undefined, !!creativeId, "thumbnail");
  // The video's latest thumbnail, shown on its Creative cards in place of
  // the first frame (direct instruction, 7 Dec 2026).
  const { data: thumbnailVersions } = useThumbnailVersions(creativeId);
  const latestThumbnail = thumbnailVersions?.find((v) => v.asset)?.asset ?? null;
  const saveThumbLink = useSaveAssetLink(creativeId ?? "", "thumbnail");
  const [thumbLinkDraft, setThumbLinkDraft] = useState<string | null>(null);
  const [thumbLinkNote, setThumbLinkNote] = useState<string | null>(null);
  const thumbLinkValue = thumbLinkDraft ?? thumbLink ?? "";
  const thumbLinkValid = !thumbLinkValue.trim() || /^https?:\/\//i.test(thumbLinkValue.trim());
  const pendingThumbLink = thumbLinkDraft !== null && thumbLinkDraft.trim() !== (thumbLink ?? "");
  async function saveThumbLinkIfChanged() {
    if (!pendingThumbLink || !thumbLinkValid) return;
    await saveThumbLink.mutateAsync(thumbLinkValue);
    setThumbLinkDraft(null);
    setThumbLinkNote(thumbLinkValue.trim() ? "Link saved." : "Link removed.");
  }
  // Saving into the current version instead (phase113, direct instruction):
  // the latest one, while nobody has commented on it.
  const updateCopy = useUpdateCopyVersion(creativeId ?? "");
  // Thumbnail Text on Image (phase118), on Production with the VO.
  const savedThumbText = isCreate ? "" : (props.creative.thumbnail_text ?? "");
  const [thumbText, setThumbText] = useState(savedThumbText);
  const [knownThumbText, setKnownThumbText] = useState(savedThumbText);
  const pendingThumbText = thumbText.trim() !== knownThumbText.trim();
  // The Production tab's words in versions (phase120): each field its own,
  // Save to V{n} or Save as V{n+1}; the window knows which version it
  // started from, to catch someone else's save.
  const { data: prodVersions, refetch: refetchProd } = useProductionVersions(creativeId);
  const saveProduction = useSaveProduction(creativeId ?? "", projectId);
  const [knownProd, setKnownProd] = useState<Record<ProductionField, string | null> | null>(null);
  useEffect(() => {
    if (prodVersions && !knownProd)
      setKnownProd({
        voiceover: prodVersions.voiceover[0]?.id ?? null,
        slide_text: prodVersions.slide_text[0]?.id ?? null,
        thumbnail_text: prodVersions.thumbnail_text[0]?.id ?? null,
      });
  }, [prodVersions, knownProd]);
  const [viewProd, setViewProd] = useState<Partial<Record<ProductionField, number>>>({});
  const [prodNote, setProdNote] = useState<Partial<Record<ProductionField, string>>>({});
  const [prodError, setProdError] = useState<Partial<Record<ProductionField, unknown>>>({});
  const [prodSaving, setProdSaving] = useState<ProductionField | null>(null);
  const latestProd = (f: ProductionField) => prodVersions?.[f][0] ?? null;
  // Deleting one (phase158), asked first as the copy's are.
  const deleteProd = useDeleteProductionVersion(creativeId ?? "", projectId);
  const [prodDeleteTarget, setProdDeleteTarget] = useState<{ field: ProductionField; id: string; versionNo: number } | null>(null);
  async function confirmDeleteProd() {
    if (!prodDeleteTarget || !prodVersions) return;
    const { field, id } = prodDeleteTarget;
    const wasLatest = id === latestProd(field)?.id;
    const next = prodVersions[field].find((v) => v.id !== id) ?? null;
    await deleteProd.mutateAsync(id);
    // The latest gone: the editor goes back to the one before it, as the
    // post does, rather than carrying the deleted words as unsaved.
    if (wasLatest) {
      if (field === "voiceover") {
        setVoiceover(next?.body ?? "");
        setSavedVoiceover((next?.body ?? "").trim());
      } else if (field === "thumbnail_text") {
        setThumbText(next?.body ?? "");
        setKnownThumbText(next?.body ?? "");
      } else {
        setSlideText(next?.slides ?? []);
        setSavedSlideText(tidySlideText(next?.slides ?? []));
      }
      setKnownProd((k) => ({ ...(k ?? { voiceover: null, slide_text: null, thumbnail_text: null }), [field]: next?.id ?? null }));
    }
    setViewProd((v) => ({ ...v, [field]: undefined }));
    setProdNote((n) => ({ ...n, [field]: undefined }));
    setProdDeleteTarget(null);
  }
  const viewedProd = (f: ProductionField) => {
    const no = viewProd[f];
    return no !== undefined && no !== latestProd(f)?.versionNo ? (prodVersions?.[f].find((v) => v.versionNo === no) ?? null) : null;
  };
  async function handleSaveProduction(field: ProductionField, mode: "current" | "new") {
    if (!creativeId) return;
    setProdNote((n) => ({ ...n, [field]: undefined }));
    setProdError((e) => ({ ...e, [field]: undefined }));
    setProdSaving(field);
    try {
      const saved = await saveProduction.mutateAsync({
        field,
        mode,
        body: field === "voiceover" ? voiceover : field === "thumbnail_text" ? thumbText : undefined,
        slides: field === "slide_text" ? draftSlideText : undefined,
        knownVersionId: knownProd?.[field] ?? latestProd(field)?.id ?? null,
      });
      setKnownProd((k) => ({ ...(k ?? { voiceover: null, slide_text: null, thumbnail_text: null }), [field]: saved.id }));
      if (field === "voiceover") setSavedVoiceover(voiceover.trim());
      else if (field === "thumbnail_text") setKnownThumbText(thumbText);
      else setSavedSlideText(draftSlideText);
      setViewProd((v) => ({ ...v, [field]: undefined }));
      setProdNote((n) => ({ ...n, [field]: mode === "new" ? `Saved as V${saved.versionNo}.` : `Saved to V${saved.versionNo}.` }));
      runProofread.mutate({ kind: "production", versionId: saved.id });
    } catch (e) {
      setProdError((x) => ({ ...x, [field]: e }));
      if (e instanceof ProductionChangedError) void refetchProd();
    } finally {
      setProdSaving(null);
    }
  }
  // Someone else's newer version, into the editor.
  async function showTheirs(field: ProductionField) {
    // Fetched, not what's to hand: pressed quickly, theirs hadn't arrived
    // yet and the box was emptied instead.
    const { data } = await refetchProd();
    if (!data) return;
    const v = data[field][0] ?? null;
    if (field === "voiceover") {
      setVoiceover(v?.body ?? "");
      setSavedVoiceover((v?.body ?? "").trim());
    } else if (field === "thumbnail_text") {
      setThumbText(v?.body ?? "");
      setKnownThumbText(v?.body ?? "");
    } else {
      setSlideText(v?.slides ?? []);
      setSavedSlideText(tidySlideText(v?.slides ?? []));
    }
    setKnownProd((k) => ({ ...(k ?? { voiceover: null, slide_text: null, thumbnail_text: null }), [field]: v?.id ?? null }));
    setProdError((x) => ({ ...x, [field]: undefined }));
  }
  const prodSaveRow = (field: ProductionField, label: string, pending: boolean) => {
    const latest = latestProd(field);
    const err = prodError[field];
    return (
      <div className="field btnrow">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {latest && (
            <button
              type="button"
              className="btn sm primary"
              disabled={!creativeId || !pending || prodSaving !== null}
              onClick={() => handleSaveProduction(field, "current")}
            >
              {prodSaving === field ? "Saving…" : `Save to V${latest.versionNo}`}
            </button>
          )}
          <button
            type="button"
            className={`btn sm${latest ? "" : " primary"}`}
            disabled={!creativeId || !pending || prodSaving !== null}
            onClick={() => handleSaveProduction(field, "new")}
          >
            {prodSaving === field ? "Saving…" : latest ? `Save as V${latest.versionNo + 1}` : `Save ${label} V1`}
          </button>
          {prodNote[field] && !pending && <span className="bsaved">{prodNote[field]}</span>}
        </div>
        {err instanceof ProductionChangedError ? (
          <p className="autherr">
            {err.message}.{" "}
            <button type="button" className="linkbtn" onClick={() => void showTheirs(field)}>
              Show Theirs
            </button>
          </p>
        ) : err ? (
          <p className="autherr">{errorMessage(err, `Couldn't save the ${label}`)}</p>
        ) : null}
      </div>
    );
  };
  // Its versions, oldest first, each with the copy's × (direct
  // instruction: as Content's copy does, from V1).
  const prodTabs = (field: ProductionField) =>
    (prodVersions?.[field].length ?? 0) > 0 ? (
      <div className="viewbar" role="tablist" aria-label={`${PROD_NAMES[field]} versions`} style={{ marginBottom: 10 }}>
        {[...prodVersions![field]].reverse().map((v) => (
          <VersionTab
            key={v.versionNo}
            versionNo={v.versionNo}
            selected={(viewProd[field] ?? latestProd(field)?.versionNo) === v.versionNo}
            onSelect={() =>
              setViewProd((x) => ({ ...x, [field]: v.versionNo === latestProd(field)?.versionNo ? undefined : v.versionNo }))
            }
            onDelete={() => setProdDeleteTarget({ field, id: v.id, versionNo: v.versionNo })}
          />
        ))}
      </div>
    ) : null;
  const oldNote = (field: ProductionField) => (
    <p className="sub" style={{ marginBottom: 10 }}>
      An earlier version, read only. Changes build on the latest, V{latestProd(field)?.versionNo}.
    </p>
  );
  // Proofreading what's saved (phase121): which version is being read now.
  const runProofread = useRunProofread();
  const proofreading = (versionId: string | null | undefined) =>
    !!versionId && runProofread.isPending && runProofread.variables?.versionId === versionId;
  const proofError = (versionId: string | null | undefined) =>
    versionId && runProofread.variables?.versionId === versionId ? runProofread.error : null;
  const prodProof = (field: ProductionField) => {
    const id = latestProd(field)?.id;
    const current: Record<string, string> =
      field === "voiceover"
        ? { voiceover }
        : field === "thumbnail_text"
          ? { thumbnail_text: thumbText }
          : Object.fromEntries(slideFields(slideText, slideCount ?? 1).map((t, i) => [`slide_${i + 1}`, t]));
    const labels: Record<string, string> =
      field === "slide_text"
        ? Object.fromEntries(slideFields(slideText, slideCount ?? 1).map((_, i) => [`slide_${i + 1}`, slideCount ? `${frameNoun} ${i + 1}` : "Text on Image"]))
        : { [field]: field === "voiceover" ? "VO" : "Thumbnail Text on Image" };
    return (
      <ProofreadList
        versionId={id}
        current={current}
        labels={labels}
        running={proofreading(id)}
        error={proofError(id)}
        onFix={(key, text) => {
          if (key === "voiceover") setVoiceover(text);
          else if (key === "thumbnail_text") setThumbText(text);
          else {
            const i = Number(key.slice("slide_".length)) - 1;
            setSlideText((prev) => {
              const next = slideFields(prev, slideCount ?? 1);
              next[i] = text;
              return next;
            });
          }
        }}
      />
    );
  };
  const refreshWiifmNote = useRefreshWiifmNote(creativeId ?? "");

  // Same "not available in create mode" shape as copyVersions/creativeVersions
  // above — approach_notes lives on the creatives row itself, which doesn't
  // exist as props.creative until the brief has been saved once.
  const approachNotes = isCreate ? [] : (props.creative.approach_notes ?? []);

  const { data: aiSettings } = useAgencyAiSettings(agencyId);
  const { data: agencyKnowledge, isLoading: agencyKnowledgeLoading } = useAgencyKnowledge(agencyId);
  const { data: clientKnowledge, isLoading: clientKnowledgeLoading } = useKnowledgeEntries(clientId ?? "");
  const modelLabel = aiSettings
    ? (modelById(aiSettings.ai_default_model)?.label ?? aiSettings.ai_default_model)
    : null;

  // Shared by Draft and both Checks — every agency Reference Material /
  // client Knowledge text entry, no cap, no filtering beyond "has a body".
  // clientNotesLabeled additionally prefixes each note with its section
  // (Tone of Voice, Rules: Copy (Do's and Don'ts), ...) — Check Brand cares which section
  // a note came from in a way Draft's own flatter prompt doesn't need to.
  const agencyNotes = useMemo(
    () => (agencyKnowledge ?? []).filter((e) => e.kind === "text" && e.body).map((e) => e.body as string),
    [agencyKnowledge],
  );
  const clientNotesLabeled = useMemo(
    () =>
      (clientKnowledge ?? [])
        .filter((e) => e.kind === "text" && e.body && !isPendingNote(e))
        .map((e) => `[${KNOWLEDGE_SECTION_LABELS[e.section] ?? e.section}] ${e.body}`),
    [clientKnowledge],
  );

  // A file-kind entry (a real agency's Reference Material is often
  // entirely PDFs, no typed notes at all) has no body to fold into
  // agencyNotes/clientNotesLabeled above — sent as real attachments
  // instead (see lib/ai/attachment.ts), PDF only for now.
  const agencyPdfAttachments = useMemo(
    () =>
      (agencyKnowledge ?? [])
        .filter((e) => e.kind === "file" && e.asset?.mime_type === "application/pdf")
        .map((e) => ({ storageKey: e.asset!.storage_key, mimeType: e.asset!.mime_type, title: e.title })),
    [agencyKnowledge],
  );
  const clientPdfAttachments = useMemo(
    () =>
      (clientKnowledge ?? [])
        .filter((e) => e.kind === "file" && e.asset?.mime_type === "application/pdf")
        .map((e) => ({ storageKey: e.asset!.storage_key, mimeType: e.asset!.mime_type, title: e.title })),
    [clientKnowledge],
  );

  // The chosen formats' own copy fields (lib/formats.ts), combined — Meta
  // Feed Ad needs primary/headline/description/cta, Instagram Post just
  // caption/alt, so a post that's both gets all six, each once. Several
  // formats (Instagram Story, Packaging, ...) need none at all.
  const copyFieldSpecs: CopyFieldSpec[] = useMemo(
    () => copyFieldsFor(formats, variantCounts).map((key) => ({ key, label: copyFieldLabel(key, formats) })),
    [formats, variantCounts],
  );

  // No mode selector — Creative and Copy are always both shown, each its
  // own clearly separated section, and Save persists whichever one the
  // agency actually touched (a file picked, and/or copy fields, are each
  // independent — you don't have to choose one to work on at a time).
  const includesCopy = copyFieldSpecs.length > 0;
  // The copy field the proofreading goes under: the last but Alt Text.
  const proofreadAfter = Math.max(0, copyFieldSpecs.findLastIndex((f) => f.key !== "alt"));
  const variantsUnused = (
    <div className="field unused">
      <label>Captions and Headlines</label>
      <p className="unused-note">For Meta ads, 1 to 10 of each. Add one in Format to write them.</p>
    </div>
  );

  // Whether Copy/Creative each have something a save would actually
  // persist right now — Copy's own dedicated Save button and Creative's
  // own (below) are how those get committed; the modal's own footer
  // button no longer does it silently on their behalf, so it needs these
  // same two answers to know whether it's safe to just close.
  const mergedCopyFields = { ...(latestCopyVersion?.fields ?? {}), ...draftFields };
  // A format with copy fields but nothing typed into any of them yet
  // (a brand-new creative, before the agency has written anything) isn't
  // "pending" just because no copy_versions row exists — there's nothing
  // there to lose, and blocking Save and Close over it would trap the
  // agency into creating an empty version just to unlock closing.
  const hasAnyCopyContent = Object.values(mergedCopyFields).some((v) => v?.trim());
  const pendingCopyChange =
    includesCopy &&
    hasAnyCopyContent &&
    !(!!latestCopyVersion && fieldsEqual(mergedCopyFields, latestCopyVersion.fields ?? {}));
  // Text on Image, saved on its own (not a version).
  const draftSlideText = tidySlideText(slideFields(slideText, slideCount));
  const pendingSlideChange = JSON.stringify(draftSlideText) !== JSON.stringify(savedSlideText);
  const draftNotes: DesignerNotes = { overall: designerNotes, slides: slideCount ? tidySlideText(slideFields(slideNotes, slideCount)) : [] };
  const knownNotesNow: KnownNotes = knownNotes ?? knownFrom(latestNotes);
  const viewedOldNotes =
    viewingNotesNo !== null && viewingNotesNo !== latestNotes?.versionNo
      ? (noteVersions?.find((v) => v.versionNo === viewingNotesNo) ?? null)
      : null;
  // Notes for Designer on their own (phase117): into the latest version, or
  // as the next.
  async function handleSaveNotes(mode: "new" | "current") {
    if (!creativeId) return;
    const no = mode === "new" ? (latestNotes?.versionNo ?? 0) + 1 : (latestNotes?.versionNo ?? 1);
    setNotesSaveNote(null);
    try {
      setKnownNotes(await saveNotes.mutateAsync({ creativeId, notes: draftNotes, known: knownNotesNow, mode }));
      setViewingNotesNo(null);
      // Saved: shown with its headings again.
      setNotesEditing(false);
      setNotesSaveNote(mode === "new" ? `Saved as V${no}.` : `Saved to V${no}.`);
    } catch {
      // Shown under the notes.
    }
  }
  const pendingNotesChange = !sameNotes(draftNotes, knownNotesNow);
  const pendingRefsChange = JSON.stringify(tidyReferences(referenceUrls)) !== JSON.stringify(savedRefs);
  const isVideo = hasVideoFormat(formats);
  // What Check VO and Text on Image compares: each slide for a carousel,
  // else what's written, unsaved included.
  const voCheckTexts = slideCount ? slideFields(slideText, slideCount) : draftSlideText;
  const pendingVoChange = isVideo && voiceover.trim() !== savedVoiceover;
  const pendingCreativeChange = carouselPending && !textPost && formats.length > 0;
  const pendingThumbnail = thumbnailPending && isVideo;
  // Words with their own field on Production, only where it's shown.
  const pendingSlideWords = pendingSlideChange && !textPost && !review;
  const pendingVoWords = pendingVoChange && !review;
  const pendingThumbWords = pendingThumbText && isVideo && !review;

  // A new post with something in it, not created yet (direct instruction:
  // clicking out of the window lost it without a word).
  const newPostStarted =
    isCreate &&
    !creativeId &&
    (!!name.trim() ||
      formats.length > 0 ||
      !!date ||
      !!dueOn ||
      !!publishOn ||
      !!destination.trim() ||
      !!concept.trim() ||
      tidyReferences(referenceUrls).length > 0 ||
      !!designerNotes.trim() ||
      !!voiceover.trim() ||
      hasAnyCopyContent);
  // Kept as versions, each saved with its own button, never by the footer
  // (decided directly, 26 Dec 2026): any not saved yet, with where it is.
  const versionParts: { label: string; tab: Tab; selector: string; show?: () => void }[] = creativeId
    ? [
        pendingNotesChange && {
          label: "the Notes for Designer",
          tab: "brief" as const,
          selector: "#nbNotes",
          show: () => {
            openFold("design");
            setViewingNotesNo(null);
          },
        },
        pendingThumbWords && {
          label: "the Thumbnail Text on Image",
          tab: "production" as const,
          selector: "#nbThumbText",
          show: () => setViewProd((v) => ({ ...v, thumbnail_text: undefined })),
        },
        pendingVoWords && {
          label: "the VO",
          tab: "production" as const,
          selector: "#nbVo",
          show: () => setViewProd((v) => ({ ...v, voiceover: undefined })),
        },
        pendingSlideWords && {
          label: "the Text on Image",
          tab: "production" as const,
          selector: '[data-focus="imageOnText"]',
          show: () => setViewProd((v) => ({ ...v, slide_text: undefined })),
        },
        pendingCreativeChange && { label: "the artwork", tab: "upload" as const, selector: '[data-focus="creative"]' },
        pendingThumbnail && {
          label: "the thumbnail",
          tab: "upload" as const,
          selector: '[aria-label="Replace the thumbnail"], [aria-label="Add the thumbnail"]',
        },
        pendingCopyChange && {
          label: "the copy",
          tab: "upload" as const,
          selector: '[data-focus="copy"]',
          show: () => {
            openFold("copy");
            setViewingCopyVersionNo(latestCopyVersion?.version_no ?? 0);
          },
        },
      ].filter((p) => !!p)
    : [];
  // Everything else, saved by the footer's Save from any tab. The slide
  // count waits for artwork dropped in with its own (holdSlides).
  const holdSlides = pendingCreativeChange && !!savedSnap && savedSnap.formats === briefNow.formats;
  const changed = (k: keyof BriefSnap) => !!creativeId && !!savedSnap && savedSnap[k] !== briefNow[k];
  const briefParts = creativeId
    ? [
        changed("name") && `the ${nameLabel}`,
        changed("formats") && "the Format",
        changed("slides") && !changed("formats") && !holdSlides && `the number of ${frameNoun.toLowerCase().replace(/y$/, "ie")}s`,
        changed("sizes") && !changed("formats") && "the size",
        changed("planned") && "the Planned Date",
        changed("due") && "the Due Date",
        changed("publish") && "the Planned Date",
        changed("team") && "the Team",
        concept.trim() !== (savedConcept ?? "") && "the Concept",
        pendingRefsChange && "the References",
        delivery === "continuous" && principles.trim() !== savedFields.principles && "the Principles",
      ].filter((p): p is string => !!p)
    : [];
  const quickParts = creativeId
    ? [
        ...briefParts,
        ...(customColumns ?? []).filter((c) => cxText(cx[c.key]) !== cxText(savedCx[c.key])).map((c) => `the ${c.label}`),
        liveEdit !== null && liveEdit !== savedLive && liveRow?.source !== "instagram" && "the Live Date",
        pendingAsset && "the Final Asset",
        pendingThumbLink && isVideo && "the Final Thumbnail",
      ].filter((p): p is string => !!p)
    : [];
  // For Cancel: all of it, in words.
  const unsavedParts = [...quickParts, ...versionParts.map((p) => p.label)];

  // What Check WIIFM/Check Brand actually check — the fields as they
  // stand right now in the editable draft, not the last saved version.
  const copyLinesForCheck = copyFieldSpecs
    .map((spec) => (draftFields[spec.key] ? `${spec.label}: ${draftFields[spec.key]}` : null))
    .filter((line): line is string => !!line)
    .join("\n");
  // A Meta ad's variants, said to be alternatives, for Check WIIFM and
  // Check Brand (lib/formats.ts).
  const variantsNoteForCheck = copyVariantsNote(formats, draftFields);
  const copyTextForCheck = variantsNoteForCheck && copyLinesForCheck ? `${copyLinesForCheck}\n\n${variantsNoteForCheck}` : copyLinesForCheck;


  // Shared by the footer's Save (closes the modal after) and the inline
  // "Save Copy" button under the copy fields (doesn't) — the actual save,
  // skipped when the merged fields are byte-for-byte identical to the
  // latest version's, same no-op guard either way. Returns whether a new
  // version was actually created.
  async function saveCopyIfChanged(): Promise<boolean> {
    if (!pendingCopyChange) return false;

    const versionId = await saveCopy.mutateAsync({
      fields: draftFields,
      latest: latestCopyVersion,
    });
    if (!isCreate) props.onCopyVersionCreated(versionId);
    // Proofread what was just saved (phase121), not awaited.
    runProofread.mutate({ kind: "copy", versionId });

    // "As and when copy versions get done, the system gives the WIIFM
    // Approach Note" — not awaited (Save Copy's own "Saved" confirmation
    // shouldn't wait on a second AI call), but tracked via the mutation's
    // own isPending/error rather than a fire-and-forget-and-forget fetch,
    // so the Checks tab's WIIFM Direction section can show "Updating…"
    // and pick up the result once it lands.
    if (agencyId && creativeId) {
      refreshWiifmNote.mutate(agencyId);
    }
    return true;
  }

  // The footer is the same on every tab (decided directly, 26 Dec 2026;
  // it was Update on the Brief and Save and Close elsewhere, and what was
  // changed on another tab was lost without a word): Save saves every
  // simple field, whichever tab it's on, and stays open; Save and Close
  // then closes. What's kept as versions is never saved by either: it has
  // its own button, and is named and shown instead.
  const [footerSaving, setFooterSaving] = useState<"save" | "close" | null>(null);
  const [footerError, setFooterError] = useState<string | null>(null);
  // Whether to say what's still to be saved with its own button.
  const [sayVersions, setSayVersions] = useState(false);
  if (sayVersions && !versionParts.length) setSayVersions(false);
  const versionSaving =
    saveCopy.isPending || updateCopy.isPending || saveNotes.isPending || saveConcept.isPending || prodSaving !== null;

  function showPart(tab: Tab, selector: string, show?: () => void) {
    setActiveTab(tab);
    show?.();
    // Once its tab is there.
    window.setTimeout(() => document.querySelector<HTMLElement>(selector)?.scrollIntoView({ block: "center" }), 60);
  }

  async function saveQuick(): Promise<boolean> {
    setFooterError(null);
    if (!name.trim()) showPart("brief", "#nbName");
    else if (pendingAsset && !assetValid) {
      showPart("upload", "#assetLink");
      return false;
    } else if (isVideo && pendingThumbLink && !thumbLinkValid) {
      showPart("upload", "#thumbLink");
      return false;
    }
    try {
      if (briefParts.length || !name.trim()) return await handleSaveBrief({ holdSlides });
      await saveRestIfChanged();
      return true;
    } catch (e) {
      setFooterError(errorMessage(e, "Couldn't save"));
      return false;
    }
  }

  async function handleFooterSave(then: "save" | "close") {
    setFooterSaving(then);
    const saved = await saveQuick();
    setFooterSaving(null);
    if (!saved) return;
    setSayVersions(versionParts.length > 0);
    if (then === "save") return;
    if (uploadCarousel.isPending) return setCloseAsk("saving");
    if (versionParts.length) {
      const first = versionParts.find((p) => p.tab === activeTab) ?? versionParts[0];
      return showPart(first.tab, first.selector, first.show);
    }
    // New copy is proofread straight away: the window stays open for it
    // (direct instruction), saying why.
    if (runProofread.isPending) return setCloseAsk("proofreading");
    onClose();
  }

  // Closing with artwork dropped in but not saved, or mid-save (reported
  // directly: people left thinking a dropped file was added). Unsaved: ask.
  // Mid-save: explain, as the save carries on behind a closed window.
  // A new post started, or a section changed and not saved: ask too.
  // Proofreading (direct instruction): not closed while Frank reads it.
  const [closeAsk, setCloseAsk] = useState<"unsaved" | "saving" | "draft" | "parts" | "proofreading" | null>(null);
  function requestClose() {
    if (runProofread.isPending) setCloseAsk("proofreading");
    else if (uploadCarousel.isPending) setCloseAsk("saving");
    else if (pendingCreativeChange && unsavedParts.length === 1) setCloseAsk("unsaved");
    else if (newPostStarted) setCloseAsk("draft");
    else if (unsavedParts.length) setCloseAsk("parts");
    else onClose();
  }

  // Save to V{n} (phase113): the changes into the latest version, offered
  // while it has no comments; stays open, as Save as V{n+1} does.
  async function handleUpdateCopyOnly() {
    if (!latestCopyVersion || !pendingCopyChange) return;
    setCopySaveNote(null);
    try {
      await updateCopy.mutateAsync({ fields: draftFields, latest: latestCopyVersion });
      setCopySaveNote(`Saved to version ${latestCopyVersion.version_no}.`);
      runProofread.mutate({ kind: "copy", versionId: latestCopyVersion.id });
      setViewingCopyVersionNo(latestCopyVersion.version_no);
      if (agencyId && creativeId) refreshWiifmNote.mutate(agencyId);
    } catch {
      // Shown under the buttons.
    }
  }

  // The inline "Save Version N" button under the copy fields — saves just
  // the copy, same as saveCopyIfChanged() itself, but stays open (the
  // agency may still want to drop artwork, or run a Check against what
  // was just saved) and reports what happened next to the button rather
  // than via the modal closing.
  async function handleSaveCopyOnly() {
    // Captured before the save, not read back after — nextCopyVersionNo is
    // derived from state as it stands right now, which is exactly the
    // version number the save about to happen would create.
    const targetVersionNo = nextCopyVersionNo;
    setCopySaveNote(null);
    try {
      const saved = await saveCopyIfChanged();
      setCopySaveNote(saved ? `Saved as version ${targetVersionNo}.` : "No changes to save.");
      if (saved) setViewingCopyVersionNo(targetVersionNo);
    } catch {
      // Surfaced via saveCopy.error / uploadError below already.
    }
  }


  // "Write with Claude" (phase52): under the caption field.
  // In the Content tab's footer, so it's in reach however far down the
  // window is scrolled (direct instruction).
  // One on each tab (decided directly, phase119): Content's drafts the
  // copy, Production's the words for making the creative.
  const writeWithClaude = (scope: CopyChatScope) => (
    <button
      type="button"
      className="btn primary btn-frank"
      data-tip={scope === "copy" ? "draft-with-frank" : undefined}
      disabled={!modelLabel || !creativeId}
      title={creativeId ? undefined : "Save the brief first"}
      onClick={() => setChatScope(scope)}
    >
      <svg className="aicon" viewBox="0 0 24 24">
        <path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3z" />
      </svg>
      {/* Named for Frank (direct instruction); the model is named in the
          window it opens. */}
      Draft with Frank
    </button>
  );

  // Under the caption, where Draft with Frank was (direct instruction):
  // the caption as it is in the box, paragraphs and all, ready to paste
  // into Instagram or another platform.
  // ...and the same under Alt Text (direct instruction): Copy Alt Text.
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copyFailedKey, setCopyFailedKey] = useState<string | null>(null);
  const copyFieldButton = (key: string, label: string) => {
    const text = draftFields[key] ?? "";
    return (
      <div className="field btnrow">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button
            type="button"
            className="btn sm copybtn"
            disabled={!text.trim()}
            onClick={async () => {
              setCopyFailedKey(null);
              try {
                await copyCaption(text);
                setCopiedKey(key);
                window.setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 2000);
              } catch {
                setCopyFailedKey(key);
              }
            }}
          >
            <svg className="aicon" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="9" y="9" width="11" height="11" rx="2" />
              <path d="M5 15V6a2 2 0 0 1 2-2h9" />
            </svg>
            {copiedKey === key ? "Copied" : `Copy ${label}`}
          </button>
          {copyFailedKey === key && (
            <span className="autherr">Couldn&rsquo;t copy. Select the {label.toLowerCase()} and copy it instead.</span>
          )}
        </div>
      </div>
    );
  };

  // The artwork's own problem shows by its Save button and progress bar
  // (reported directly: a failed video save looked like a loader that
  // stopped, its reason at the foot of the window); the copy's stays here.
  const artworkError =
    fileError || (uploadCarousel.error ? errorMessage(uploadCarousel.error, "Couldn't save the slides") : null);
  const uploadError = saveCopy.error ? errorMessage(saveCopy.error, "Couldn't save") : null;

  // Edit mode: project name up top, the post's own name and format
  // underneath it, smaller — e.g. "Winter Social Campaign" /
  // "No Fluff Founder Series - Instagram Reel". Create mode has neither a
  // real post name nor a settled format yet, so it keeps the plain,
  // single-line title.
  const title = isCreate ? (
    `New ${word.one}`
  ) : (
    <>
      <div className="modal-title-project">{props.creative.projects?.name ?? "Untitled Project"}</div>
      <div className="modal-title-post">
        {props.creative.name} - {formatsLabel(formats)}
      </div>
    </>
  );
  const titleAriaLabel = isCreate
    ? `New ${word.one}`
    : `${props.creative.projects?.name ?? "Untitled Project"} — ${props.creative.name}`;

  return (
    <>
    <Modal
      title={title}
      ariaLabel={titleAriaLabel}
      hideCloseButton
      onClose={requestClose}
      footerNote={
        sayVersions || footerError || briefError ? (
          <>
            {(footerError || briefError) && (
              <p className="autherr">{footerError ?? errorMessage(briefError, `Couldn't save the ${word.lower}`)}</p>
            )}
            {sayVersions && versionParts.length > 0 && (
              <p role="status">
                {capitalised(listInWords(versionParts.map((p) => p.label)))}{" "}
                {versionParts.length > 1 || versionParts[0].label.endsWith("Notes for Designer")
                  ? `aren\u2019t saved yet. ${versionParts.length > 1 ? "Each has its" : "They have their"} own Save button.`
                  : "isn\u2019t saved yet. It has its own Save button."}
              </p>
            )}
          </>
        ) : undefined
      }
      footer={
        <>
          {/* Design with Frank (phase110) on the Brief, Draft with Frank on
              Production and Content (direct instruction), with no note
              beside or under it (direct instruction). */}
          {activeTab === "brief" && (
            <button
              type="button"
              className="btn primary btn-frank"
              data-tip="design-with-frank"
              disabled={!modelLabel || !conceptReady}
              title={conceptReady ? undefined : "Save the Concept first"}
              onClick={() => setDesignOpen(true)}
            >
              <svg className="aicon" viewBox="0 0 24 24">
                <path d="M12 3l1.8 6.2L20 11l-6.2 1.8L12 19l-1.8-6.2L4 11l6.2-1.8L12 3z" />
              </svg>
              Design with Frank
            </button>
          )}
          {activeTab === "upload" && creativeId && writeWithClaude("copy")}
          {activeTab === "production" && creativeId && writeWithClaude("production")}
          <div className="grow" />
          <button type="button" className="btn" onClick={requestClose}>
            Cancel
          </button>
          {creativeId ? (
            <>
              <button
                type="button"
                className={`btn savebtn${showSaved && !footerSaving ? " saved" : ""}`}
                disabled={!!footerSaving || versionSaving}
                onClick={() => void handleFooterSave("save")}
              >
                {footerSaving === "save" ? "Saving…" : showSaved && !footerSaving ? "Saved" : "Save"}
              </button>
              <button
                type="button"
                className="btn primary"
                disabled={!!footerSaving || versionSaving}
                onClick={() => void handleFooterSave("close")}
              >
                {footerSaving === "close" ? "Saving…" : "Save and Close"}
              </button>
            </>
          ) : (
            <button type="button" className="btn primary" disabled={briefSaving} onClick={() => handleSaveBrief()}>
              {briefSaving ? "Saving…" : `Create ${word.one}`}
            </button>
          )}
        </>
      }
    >
      {/* Someone else on the team has this post open to edit too (phase82):
          said, not locked; a save that would undo theirs asks first. */}
      {!isCreate && (props.othersEditing?.length ?? 0) > 0 && (
        <p className="presence-banner" role="status">
          {props.othersEditing!.join(" and ")} {props.othersEditing!.length === 1 ? "is" : "are"} editing this {word.lower} too.
          Frank will check before your save replaces any of their changes.
        </p>
      )}
      <div className="mtabs" role="tablist">
        <button
          type="button"
          className={`mtab${briefPopulated ? " populated" : ""}`}
          role="tab"
          aria-selected={activeTab === "brief"}
          onClick={() => setActiveTab("brief")}
        >
          Brief
        </button>
        {/* No Production on a Review type: its words are the copy. */}
        {!review && (
          <button
            type="button"
            className={`mtab${productionPopulated ? " populated" : ""}`}
            role="tab"
            aria-selected={activeTab === "production"}
            disabled={!creativeId}
            title={!creativeId ? "Save the brief first" : undefined}
            onClick={() => creativeId && setActiveTab("production")}
          >
            Production
          </button>
        )}
        <button
          type="button"
          className={`mtab${uploadPopulated ? " populated" : ""}`}
          role="tab"
          aria-selected={activeTab === "upload"}
          disabled={!creativeId}
          title={!creativeId ? "Save the brief first" : undefined}
          onClick={() => creativeId && setActiveTab("upload")}
        >
          Content
        </button>
        <button
          type="button"
          className="mtab"
          role="tab"
          aria-selected={activeTab === "checks"}
          disabled={!creativeId}
          title={!creativeId ? "Save the brief first" : undefined}
          onClick={() => creativeId && setActiveTab("checks")}
        >
          Checks
        </button>
      </div>

      {activeTab === "brief" && (
        <div className="mtabbody">
          {/* Made or changed by speaking (direct instruction); a post
              already made passes its brief, so only what's said changes. */}
          {agencyId && (
            <VoicePost
              agencyId={agencyId}
              projectId={projectId}
              delivery={delivery}
              current={
                creativeId
                  ? { name, formats, slideCount: slideCountChoice, date, time, dueOn, concept, referenceUrls, teamUserIds }
                  : undefined
              }
              onFill={applyVoice}
            />
          )}
          <div className="msection-h">Details</div>
          <p className="msection-d">The basics — what this is, its format, when it&rsquo;s due, and who&rsquo;s on it.</p>

          <div className="field">
            <label htmlFor="nbName">{nameLabel}</label>
            <input
              id="nbName"
              className="bin one"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (nameError) setNameError(null);
              }}
              placeholder="e.g. Trials countdown — 3 days"
            />
            {nameError && <p className="autherr">{nameError}</p>}
          </div>

          {cxFields(ownFields)}

          <div className="field">
            <label htmlFor="nbFmt">
              Format <span className="hint opt">(optional for now: tick every format this goes out as)</span>
            </label>
            <FormatPicker
              id="nbFmt"
              value={formats}
              delivery={delivery}
              // Its project type's formats (Paid Campaign's ads only).
              onlyCategories={typeFormatCategories(projectType?.columns)}
              allowEmpty={isCreate && !creativeId}
              onChange={(next) => {
                setFormats(next);
                if (next.length) setFormatError(null);
              }}
            />
            {formatError && <p className="autherr">{formatError}</p>}
          </div>

          <FormatSizeFields formats={formats} value={sizes} onChange={setSizes} />

          {/* Every table column has its place here, greyed where the post's
              formats don't use it (direct instruction, 9 Dec 2026). */}
          {!frames && formats.length > 0 && tableShows("slides") && (
            <div className="field unused">
              <label>Slides</label>
              <p className="unused-note">For carousels and Story series. Add one in Format to set it.</p>
            </div>
          )}
          {frames && (
            <div className="field">
              <label htmlFor="nbSlides">
                {frames.noun === "Story" ? (
                  <>
                    Stories <span className="hint">(how many stories this post has)</span>
                  </>
                ) : (
                  <>
                    Slides <span className="hint">(how many slides this carousel has)</span>
                  </>
                )}
              </label>
              <select
                id="nbSlides"
                value={slideCount ?? frames.min}
                onChange={(e) => setSlideCountChoice(Number(e.target.value))}
              >
                {Array.from({ length: frames.max - frames.min + 1 }, (_, i) => i + frames.min).map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isCreate && repeatIssue && (
            <div className="note">
              <svg viewBox="0 0 24 24">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 16v-5M12 8h.01" />
              </svg>
              <div>
                This client has raised {repeatIssue.count} {repeatIssue.label} issues on{" "}
                {formatsLabel([format])} in the last 90 days.
              </div>
            </div>
          )}

          {delivery === "scheduled" ? (
            // Date and time side by side, without the browser's own pickers
            // inside them; the one picker sits at the end of the row
            // (direct instruction).
            <div className="frow dtrow">
              <div className="field">
                <label htmlFor="nbDate">Planned Date</label>
                {/* Frank's own calendar, opened by a click anywhere on the
                    field, as the table's dates are (direct instruction). */}
                <DateField
                  id="nbDate"
                  className="bin one"
                  value={date}
                  onChange={setDate}
                />
              </div>
              <div className="field">
                <label htmlFor="nbTime">Time</label>
                <TimeField id="nbTime" className="bin one" value={time} onChange={setTime} />
              </div>
              {hasLiveColumn && (
                <div className="field">
                  <label htmlFor="nbLive">Live Date</label>
                  {liveRow?.source === "instagram" ? (
                    <span className="bin one" id="nbLive" title="Found on the client's Instagram">
                      {new Date(liveRow.live_at).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}
                    </span>
                  ) : (
                    <DateField id="nbLive" className="bin one" value={liveOn} onChange={setLiveEdit} />
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="frow">
              {/* When the work is due, and when it goes live (phase140,
                  decided directly). */}
              <div className="field">
                <label htmlFor="nbDue">Due Date</label>
                <DateField id="nbDue" className="bin one" value={dueOn} onChange={setDueOn} />
              </div>
              <div className="field">
                <label htmlFor="nbPublish">Planned Date</label>
                <DateField id="nbPublish" className="bin one" value={publishOn} onChange={setPublishOn} />
              </div>
            </div>
          )}

          <div className="field">
            <label htmlFor="nbTeam">Team</label>
            <TeamPicker
              id="nbTeam"
              // The project's team only (direct instruction); anyone already on
              // the post stays listed until taken off, so nothing goes quietly.
              options={(teamMembers ?? [])
                .filter(
                  (m) =>
                    (m.accepted_at && !m.removed_at && !!projectTeam?.includes(m.user_id)) ||
                    teamUserIds.includes(m.user_id),
                )
                .map((m) => ({
                  id: m.user_id,
                  name: m.user?.name ?? m.user?.email ?? "—",
                  role: projectRoles?.[m.user_id] ?? null,
                  team: roleParts?.types[m.user_id] ?? null,
                }))}
              value={teamUserIds}
              onChange={(next) => {
                setTeamPrefilled(true);
                setTeamUserIds(next);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="nbLanguage">Language</label>
            <select
              id="nbLanguage"
              className="bin one"
              value={language ?? ""}
              disabled={setLanguage.isPending}
              onChange={(e) => {
                const next = e.target.value || null;
                setLanguageState(next);
                // A post already made: saved now. A new one: with the post.
                if (creativeId) setLanguage.mutate({ creativeId, language: next });
              }}
            >
              <LanguageOptions clientId={clientId} />
            </select>
            {setLanguage.error && <p className="autherr">{errorMessage(setLanguage.error, "Couldn't save the language")}</p>}
          </div>

          <div className="field">
            <label htmlFor="nbCollection">
              Collection <span className="opt">(Optional)</span>
            </label>
            <CollectionPicker
              id="nbCollection"
              className="fmtpick colnfield"
              clientId={clientId}
              value={collection}
              disabled={saveCollection.isPending}
              onChange={(next) => {
                setCollection(next);
                // A post already made: saved now. A new one: with the post.
                if (creativeId) saveCollection.mutate({ creativeIds: [creativeId], collectionId: next?.id ?? null }, { onError: () => setCollection(savedCollection) });
              }}
              onDeleted={() => setCollection(null)}
            >
              {collection ? collection.name : <span className="fmtpick-none">None</span>}
            </CollectionPicker>
            {saveCollection.error && <p className="autherr">{errorMessage(saveCollection.error, "Couldn't save the collection")}</p>}
          </div>

          {/* How many captions and headlines this ad needs (phase224,
              decided directly, 17 Dec 2026): the Content tab asks for that
              many, Caption A, B… and Headline A, B…. */}
          {variantCountsShown && (
            <div className="frow">
              {(
                [
                  ["nbCaptions", "Captions", "captions"],
                  ["nbHeadlines", "Headlines", "headlines"],
                ] as const
              ).map(([id, label, which]) => (
                <div className="field" key={id}>
                  <label htmlFor={id}>{label}</label>
                  <select
                    id={id}
                    className="bin one"
                    value={variantCounts[which]}
                    disabled={setVariantCounts.isPending}
                    onChange={(e) => {
                      const next = { ...variantCounts, [which]: Number(e.target.value) };
                      setVariantCountsState(next);
                      // A post already made: saved now. A new one: with it.
                      if (creativeId) setVariantCounts.mutate({ creativeId, ...next });
                    }}
                  >
                    {Array.from({ length: MAX_VARIANTS }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n} ({VARIANT_LETTERS[0]}
                        {n > 1 ? ` to ${VARIANT_LETTERS[n - 1]}` : ""})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          )}
          {variantCountsShown && setVariantCounts.error && (
            <p className="autherr">{errorMessage(setVariantCounts.error, "Couldn't save how many captions and headlines")}</p>
          )}

          <FoldHead label="Concept" foldable={review} folded={folded("concept")} onToggle={() => toggleFold("concept")} />
          {!folded("concept") && (
          <>
          <p className="msection-d">What is being made and why, and what it&rsquo;s modelled on: the brief the Content tab drafts against.</p>

          <div className="field">
            <label htmlFor="nbConcept">Concept</label>
            <textarea
              id="nbConcept"
              className="bin"
              rows={4}
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="What the piece says, who it is for, what it is answering, and how it should look."
            />
          </div>

          {/* Save Concept (direct instruction, as Save Content is on the
              Content tab): on a saved post, the Concept; on a new one, the
              Concept locked in for Design with Frank, saved by Create Post.
              References (under Design) and Notes for Designer save on their
              own. */}
          <div className="field btnrow">
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <button
                type="button"
                className="btn sm primary"
                disabled={!concept.trim() || conceptReady || saveConcept.isPending}
                onClick={handleSaveConcept}
              >
                {saveConcept.isPending ? "Saving…" : "Save Concept"}
              </button>
              {conceptNote && conceptReady && <span className="bsaved">{conceptNote}</span>}
            </div>
            {saveConcept.error && (
              <p className="autherr">
                {saveConcept.error instanceof ConceptChangedError
                  ? saveConcept.error.message
                  : errorMessage(saveConcept.error, "Couldn't save the Concept")}
              </p>
            )}
          </div>
          {cxFields(fieldsIn("concept"))}
          </>
          )}
          {/* Design (direct instruction: its own section, not under Concept):
              Notes for Designer, overall then by slide, in versions as the
              Content tab's copy is (phase117), saved on their own. */}
          {/* Folded away on a Review type (decided directly, 19 Dec 2026). */}
          <FoldHead label="Design" foldable={review} folded={folded("design")} onToggle={() => toggleFold("design")} />
          {!folded("design") && (
          <>
          <p className="msection-d">
            How it should look, for the designer. The notes and reference images are the team&rsquo;s only; clients see the reference links.
          </p>

          {/* Notes for Designer on the Brief (direct instruction): the post's
              overall note, on every post, and one per slide or story once
              there are several; the team's only (phase112). Shown with
              their headings (NotesText) until clicked to type in (decided
              directly). Design with Frank's Use This fills them. */}
          <div className="field">
            <label htmlFor="nbNotes">
              Notes for Designer <span className="hint opt">(optional)</span>
            </label>
            {noteVersions && noteVersions.length > 1 && (
              <div className="viewbar" style={{ marginBottom: 10 }}>
                {[...noteVersions].reverse().map((v) => (
                  <VersionTab
                    key={v.versionNo}
                    versionNo={v.versionNo}
                    selected={(viewingNotesNo ?? latestNotes?.versionNo) === v.versionNo}
                    onSelect={() => setViewingNotesNo(v.versionNo === latestNotes?.versionNo ? null : v.versionNo)}
                  />
                ))}
              </div>
            )}
            {viewedOldNotes ? (
              <>
                <p className="sub" style={{ marginBottom: 10 }}>
                  An earlier version, read only. Changes build on the latest, V{latestNotes?.versionNo}.
                </p>
                <div className="notesview ro">
                  {viewedOldNotes.overall.trim() ? <NotesText text={viewedOldNotes.overall} /> : <span className="tdim">—</span>}
                  {viewedOldNotes.slides.map((n, i) =>
                    n.trim() ? (
                      <span className="nt-slide" key={i}>
                        <b>{frameNoun} {i + 1}:</b> {n}
                      </span>
                    ) : null,
                  )}
                </div>
              </>
            ) : notesEditing || !designerNotes.trim() ? (
              <textarea
                id="nbNotes"
                className="bin"
                rows={designerNotes ? 10 : 3}
                value={designerNotes}
                autoFocus={notesEditing}
                onFocus={() => setNotesEditing(true)}
                onBlur={() => setNotesEditing(false)}
                onChange={(e) => {
                  setDesignerNotes(e.target.value);
                  setNotesSaveNote(null);
                }}
                placeholder="What the designer should know: the idea, layout, style, things to avoid."
              />
            ) : (
              <div
                id="nbNotes"
                className="notesview"
                role="button"
                tabIndex={0}
                aria-label="Edit the Notes for Designer"
                onClick={() => setNotesEditing(true)}
                onFocus={() => setNotesEditing(true)}
              >
                <NotesText text={designerNotes} />
              </div>
            )}
          </div>
          {!!slideCount && !viewedOldNotes && (
            <div className="field" data-focus="slideNotes">
              <label>
                Notes for Designer, by {frameNoun.toLowerCase()} <span className="hint opt">(optional)</span>
              </label>
              <ListEditor
                itemLabel={(i) => `${frameNoun} ${i + 1}`}
                values={slideFields(slideNotes, slideCount)}
                onChange={(next) => {
                  setSlideNotes(next);
                  setNotesSaveNote(null);
                }}
                fixed
                bare
              />
            </div>
          )}
          {creativeId && !viewedOldNotes && (
            <div className="field btnrow">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {/* Greyed until there's a change, as Copy's are. Notes have
                    no comments, so saving into the latest is always offered. */}
                {latestNotes && (
                  <button
                    type="button"
                    className="btn sm primary"
                    disabled={saveNotes.isPending || !pendingNotesChange}
                    // Keeps the text box from closing (and the button
                    // moving) before the click lands.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => handleSaveNotes("current")}
                  >
                    {saveNotes.isPending ? "Saving…" : `Save to V${latestNotes.versionNo}`}
                  </button>
                )}
                <button
                  type="button"
                  className={`btn sm${latestNotes ? "" : " primary"}`}
                  disabled={saveNotes.isPending || !pendingNotesChange}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => handleSaveNotes("new")}
                >
                  {saveNotes.isPending
                    ? "Saving…"
                    : latestNotes
                      ? `Save as V${latestNotes.versionNo + 1}`
                      : "Save Notes V1"}
                </button>
                {notesSaveNote && !pendingNotesChange && <span className="bsaved">{notesSaveNote}</span>}
              </div>
            </div>
          )}
          {saveNotes.error instanceof DesignerNotesChangedError ? (
            <p className="autherr">
              {saveNotes.error.message}{" "}
              <button
                type="button"
                className="linkbtn"
                onClick={() => {
                  const theirs = (saveNotes.error as DesignerNotesChangedError).theirs;
                  setOverallDraft(theirs.overall);
                  setSlideNotesDraft(theirs.slides);
                  setKnownNotes(theirs);
                  saveNotes.reset();
                }}
              >
                Show Theirs
              </button>
            </p>
          ) : (
            saveNotes.error && <p className="autherr">{errorMessage(saveNotes.error, "Couldn't save the Notes for Designer")}</p>
          )}

          {/* References (direct instruction: under Notes for Designer, not
              Concept): links, and images pasted into any of it (phase111).
              Clients still read the links (their Brief, the table); the
              images are the team's only. Saved on their own. */}
          <div
            className="field"
            onPaste={(e) => {
              const files = imageFiles(e.clipboardData?.items);
              if (!files.length) return;
              e.preventDefault();
              setPastedRefImages({ files, at: Date.now() });
            }}
          >
            <label htmlFor="nbRef">
              References, Assets, Links <span className="hint opt">(optional)</span>
            </label>
            {referenceUrls.map((url, i) => {
              const href = linkHref(url);
              return (
                <div className="refrow" key={i}>
                  <input
                    id={i === 0 ? "nbRef" : undefined}
                    className="bin one"
                    aria-label={`Reference ${i + 1}`}
                    value={url}
                    onChange={(e) =>
                      setReferenceUrls((prev) => prev.map((u, k) => (k === i ? e.target.value : u)))
                    }
                    placeholder="A post, article or page this is modelled on"
                  />
                  {href && (
                    <a className="btn sm" href={href} target="_blank" rel="noreferrer" aria-label={`Open reference ${i + 1}`}>
                      Open
                    </a>
                  )}
                  {referenceUrls.length > 1 && (
                    <button
                      type="button"
                      className="refx"
                      aria-label={`Remove reference ${i + 1}`}
                      onClick={() => setReferenceUrls((prev) => prev.filter((_, k) => k !== i))}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
            {/* Named as the field is (direct instruction). */}
            <button type="button" className="badd" onClick={() => setReferenceUrls((prev) => [...prev, ""])}>
              + Add Reference, Asset or Link
            </button>
            <ReferenceImages
              creativeId={creativeId}
              agencyId={agencyId}
              pending={pendingRefImages}
              onPendingChange={setPendingRefImages}
              incoming={pastedRefImages}
            />
            {refSaveError && <p className="autherr">{refSaveError}</p>}
          </div>
          {creativeId && (
            <div className="field btnrow">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  type="button"
                  className="btn sm primary"
                  disabled={!pendingRefsChange || saveConcept.isPending}
                  onClick={handleSaveReferences}
                >
                  {saveConcept.isPending ? "Saving…" : "Save References"}
                </button>
                {refsNote && !pendingRefsChange && <span className="bsaved">{refsNote}</span>}
              </div>
              {saveConcept.error && pendingRefsChange && (
                <p className="autherr">
                  {saveConcept.error instanceof ConceptChangedError
                    ? saveConcept.error.message
                    : errorMessage(saveConcept.error, "Couldn't save the References")}
                </p>
              )}
            </div>
          )}

          {cxFields(fieldsIn("design"))}
          </>
          )}

          {/* Everything else the brief records (direct instruction: not
              under Concept or between the notes): Other Content's
              Principles, and the project's own fields. */}
          {(delivery === "continuous" || otherFields.length > 0) && (
            <>
              <div className="msection-h">Other Fields</div>
              <p className="msection-d">Saved with Save, or Save and Close.</p>
            </>
          )}
          {/* Other Content's Principles, here now no cell is edited in
              place (direct instruction). */}
          {delivery === "continuous" && (
            <div className="field">
              <label htmlFor="nbPrinciples">
                Principles <span className="hint opt">(optional)</span>
              </label>
              <input
                id="nbPrinciples"
                className="bin one"
                value={principles}
                onChange={(e) => setPrinciples(e.target.value)}
                placeholder="The psychological angle"
              />
            </div>
          )}
          {otherFields.length > 0 && (
            <div className="field">
              <label>Project Fields</label>
              {otherFields.map((col) => (
                <div className="brow" key={col.id} data-cx={col.key}>
                  <b>{col.label}</b>
                  <CxCell
                    column={col}
                    value={cx[col.key] ?? null}
                    onSave={(value) => setCx((prev) => ({ ...prev, [col.key]: value }))}
                  />
                </div>
              ))}
            </div>
          )}

        </div>
      )}

      {activeTab === "production" && creativeId && (
        <div className="mtabbody">
          {/* Production (direct instruction): what goes into making the
              creative, in the order it's made. A video's Thumbnail Text on
              Image (phase118) and VO, then the Text on Image, then the
              Notes for Designer as last saved on the Brief, read only. */}
          {!isVideo && tableShows("thumbnailText") && (
            <>
              <div className="msection-h unused">Thumbnail Text on Image</div>
              <p className="unused-note">For video formats. Add one in Format to write it.</p>
            </>
          )}
          {isVideo && (
            <>
              <div className="msection-h">Thumbnail Text on Image</div>
              <p className="msection-d">The words on the video&rsquo;s thumbnail, saved as versions. The thumbnail itself is on the Content tab.</p>
              {prodTabs("thumbnail_text")}
              {viewedProd("thumbnail_text") ? (
                <>
                  {oldNote("thumbnail_text")}
                  <p className="fd-d fd-pre">{viewedProd("thumbnail_text")!.body || "—"}</p>
                </>
              ) : (
              <>
              <div className="field">
                <textarea
                  id="nbThumbText"
                  className="bin"
                  rows={2}
                  aria-label="Thumbnail Text on Image"
                  maxLength={2000}
                  value={thumbText}
                  onChange={(e) => {
                    setThumbText(e.target.value);
                  }}
                />
              </div>
              {prodSaveRow("thumbnail_text", "Thumbnail Text on Image", pendingThumbText)}
              {prodProof("thumbnail_text")}
              </>
              )}
            </>
          )}

          {/* A video's VO script (phase88, direct instruction): its own
              section after the Creative, laid out as Text on Image below
              it, saved on the post with its own Save. */}
          {!isVideo && tableShows("voiceover") && (
            <>
              <div className="msection-h unused">VO</div>
              <p className="unused-note">For video formats. Add one in Format to write it.</p>
            </>
          )}
          {isVideo && (
            <>
              <div className="msection-h">VO</div>
              <p className="msection-d">The voiceover script, the words spoken over the video, saved as versions.</p>
              {prodTabs("voiceover")}
              {viewedProd("voiceover") ? (
                <>
                  {oldNote("voiceover")}
                  <p className="fd-d fd-pre">{viewedProd("voiceover")!.body || "—"}</p>
                </>
              ) : (
              <>
              <div className="field">
                <label htmlFor="nbVo">Script</label>
                <FitTextarea
                  id="nbVo"
                  className="bin tallbox"
                  aria-label="VO"
                  maxLength={5000}
                  placeholder="Write the voiceover script…"
                  value={voiceover}
                  onChange={(e) => {
                    setVoiceover(e.target.value);
                  }}
                />
              </div>
              {prodSaveRow("voiceover", "VO", pendingVoChange)}
              {prodProof("voiceover")}
              </>
              )}
            </>
          )}

          {textPost && (
            <>
              <div className="msection-h unused">Text on Image</div>
              <p className="unused-note">Not for a words-only {word.lower}: it has no artwork.</p>
            </>
          )}
          {/* Not for a words-only post (LinkedIn Text Post, SMS…). */}
          {!textPost && (
          <>
          {/* Text on Image (phase57), in versions (phase120). */}
          <div className="msection-h">Text on Image</div>
          <p className="msection-d">
            {slideCount
              ? `The words on each ${frameNoun.toLowerCase()}'s artwork, one entry per ${frameNoun.toLowerCase()}, saved as versions.`
              : "The words on the artwork itself, saved as versions."}
          </p>
          {prodTabs("slide_text")}
          {viewedProd("slide_text") ? (
            <>
              {oldNote("slide_text")}
              {viewedProd("slide_text")!.slides.some((t) => t.trim()) ? (
                viewedProd("slide_text")!.slides.map((t, i) =>
                  t.trim() ? (
                    <p className="fd-d" key={i}>
                      {slideCount ? <b>{frameNoun} {i + 1}: </b> : null}
                      {t}
                    </p>
                  ) : null,
                )
              ) : (
                <p className="fd-d">—</p>
              )}
            </>
          ) : (
          <>
          <div data-focus="imageOnText">
          <ListEditor
            itemLabel={(i) => (slideCount ? `${frameNoun} ${i + 1}` : "Text on Image")}
            values={slideFields(slideText, slideCount ?? 1)}
            onChange={(next) => {
              setSlideText(next);
            }}
            fixed
            bare
            tall
          />
          </div>
          {prodSaveRow("slide_text", "Text on Image", pendingSlideChange)}
          {prodProof("slide_text")}
          </>
          )}
          </>
          )}


          {/* The Notes for Designer as saved on the Brief, where they're
              made (decided directly), read only here. */}
          <div className="msection-h">Notes for Designer</div>
          <p className="msection-d">
            {latestNotes ? `V${latestNotes.versionNo}, as saved on the Brief, where they\u2019re changed.` : "Written on the Brief."}
          </p>
          {latestNotes && (latestNotes.overall.trim() || latestNotes.slides.some((n) => n.trim())) ? (
            <div className="notesview ro">
              {latestNotes.overall.trim() && <NotesText text={latestNotes.overall} />}
              {latestNotes.slides.map((n, i) =>
                n.trim() ? (
                  <span className="nt-slide" key={i}>
                    <b>{frameNoun} {i + 1}:</b> {n}
                  </span>
                ) : null,
              )}
            </div>
          ) : (
            <p className="sub">None saved yet.</p>
          )}
          <div className="field btnrow">
            <button type="button" className="btn sm" onClick={() => setActiveTab("brief")}>
              Edit on the Brief
            </button>
          </div>
          {/* The project's own fields placed here (phase206). */}
          {fieldsIn("production").length > 0 && (
            <>
              <div className="msection-h">Project Fields</div>
              <p className="msection-d">Saved with Save, or Save and Close.</p>
              {cxFields(fieldsIn("production"))}
            </>
          )}
        </div>
      )}
      {activeTab === "upload" && creativeId && !formats.length && (
        <div className="mtabbody">
          {/* A post can be made without a format (phase114); its copy
              fields and artwork shape come from it, so first that. */}
          <div className="msection-h">Choose a Format First</div>
          <p className="msection-d">
            This post&rsquo;s copy fields and artwork shape come from its format. Choose one on the Brief, then add the
            creative and copy here.
          </p>
          <div className="field btnrow">
            <button
              type="button"
              className="btn sm primary"
              onClick={() => {
                setActiveTab("brief");
                setTimeout(() => document.querySelector<HTMLElement>("#nbFmt")?.click(), 50);
              }}
            >
              Choose a Format
            </button>
          </div>
        </div>
      )}
      {/* Kept while another tab's open if there's a file in it not saved
          yet: it was dropped, without a word, on changing tab. */}
      {(activeTab === "upload" || pendingCreativeChange || pendingThumbnail) && creativeId && !!formats.length && (
        <div className="mtabbody" hidden={activeTab !== "upload"}>
          {/* A words-only post has no artwork to upload: its place here,
              greyed (direct instruction, 9 Dec 2026). */}
          {textPost && (
            <>
              <div className="msection-h unused">Creative</div>
              <p className="unused-note">Not for a words-only {word.lower}: it has no artwork.</p>
            </>
          )}
          {!textPost && (
          <>
          <div className="msection-h">Creative</div>
          <p className="msection-d">The artwork or video for this {word.lower}.</p>
          <div className="field" data-focus="creative">
            {/* Every version in a row, Add New Version first, then the
                newest to the oldest (direct instruction). */}
            <VersionStrip
              versions={creativeVersions}
              slideCount={slideCount ?? 1}
              noun={frameNoun}
              aspectRatio={aspectRatioCss(format, keptSizes)}
              shown={shownCreative}
              onShow={setShownCreative}
              onDelete={(v) => setDeleteTarget({ kind: "creative", id: v.id, versionNo: v.version_no })}
              nextVersionNo={nextCreativeVersionNo}
              saving={uploadCarousel.isPending}
              savingLabel={savingLabel}
              saveNote={creativeSaveNote}
              onSave={handleSaveCarousel}
              onPendingChange={setCarouselPending}
              onError={setFileError}
              maxSlides={frames?.noun === "Slide" ? frames.max : undefined}
              onSlideCount={setSlideCountChoice}
              videoPoster={isVideo ? latestThumbnail : null}
            />
            </div>

          {uploadProgress && uploadCarousel.isPending && (
            <UploadProgressBar progress={uploadProgress} versionNo={nextCreativeVersionNo} />
          )}
          {artworkError && !uploadCarousel.isPending && <p className="autherr">{artworkError}</p>}
          </>
          )}

          {/* Where the finished creative is (phase126, direct
              instruction), straight after the Creative. The team's only. */}
          <div className="msection-h">Final Asset</div>
          <p className="msection-d">
            A link to the finished creative, such as its Google Drive folder. It shows as Final Asset in the table and on the post, for
            your team only.
          </p>
          <div className="field" data-focus="asset">
            <label htmlFor="assetLink">Link</label>
            <input
              id="assetLink"
              type="url"
              inputMode="url"
              placeholder="https://drive.google.com/…"
              value={assetValue}
              onChange={(e) => {
                setAssetDraft(e.target.value);
                setAssetNote(null);
              }}
            />
            {!assetValid && <p className="autherr">Paste the whole link, starting with https://</p>}
            {/* Once saved, the link itself opens it (direct instruction). */}
            {assetLink && !pendingAsset && (
              <a className="fd-ref asset-saved" href={assetLink} target="_blank" rel="noopener noreferrer">
                {assetLink}
              </a>
            )}
          </div>
          <div className="field btnrow">
            <button
              type="button"
              className="btn sm primary"
              disabled={!pendingAsset || !assetValid || saveAsset.isPending}
              onClick={() => saveAssetIfChanged().catch(() => {})}
            >
              {saveAsset.isPending ? "Saving…" : assetLink && !assetValue.trim() ? "Remove Link" : "Save Link"}
            </button>
            {assetNote && <span className="bsaved">{assetNote}</span>}
          </div>
          {saveAsset.error && <p className="autherr">{errorMessage(saveAsset.error, "Couldn't save the link")}</p>}

          {/* A video's Thumbnail and its words (phase118, direct
              instruction), after the Creative. */}
          {isVideo && creativeId && agencyId && (
            <ThumbnailSection
              creativeId={creativeId}
              agencyId={agencyId}
              aspectRatio={aspectRatioCss(format, keptSizes)}
              // Pick from Video (direct instruction): the latest version's
              // first video, to take a frame from.
              videoKey={versionSlides(creativeVersions[0]).find((sl) => sl.asset.mime_type.startsWith("video/"))?.asset.storage_key ?? null}
              videoRatio={formatRatio(format, keptSizes)}
              onPendingChange={setThumbnailPending}
            />
          )}

          {/* Where a video's finished thumbnail is (phase198, decided
              directly 7 Dec 2026), after the Thumbnail, as Final Asset
              follows the Creative (direct instruction). The team's only. */}
          {isVideo && (
            <>
              <div className="msection-h">Final Thumbnail</div>
              <p className="msection-d">
                A link to the finished thumbnail, such as its Google Drive folder. It shows as Final Thumbnail in the table, for your team
                only.
              </p>
              <div className="field" data-focus="thumbLink">
                <label htmlFor="thumbLink">Link</label>
                <input
                  id="thumbLink"
                  type="url"
                  inputMode="url"
                  placeholder="https://drive.google.com/…"
                  value={thumbLinkValue}
                  onChange={(e) => {
                    setThumbLinkDraft(e.target.value);
                    setThumbLinkNote(null);
                  }}
                />
                {!thumbLinkValid && <p className="autherr">Paste the whole link, starting with https://</p>}
                {thumbLink && !pendingThumbLink && (
                  <a className="fd-ref asset-saved" href={thumbLink} target="_blank" rel="noopener noreferrer">
                    {thumbLink}
                  </a>
                )}
              </div>
              <div className="field btnrow">
                <button
                  type="button"
                  className="btn sm primary"
                  disabled={!pendingThumbLink || !thumbLinkValid || saveThumbLink.isPending}
                  onClick={() => saveThumbLinkIfChanged().catch(() => {})}
                >
                  {saveThumbLink.isPending ? "Saving…" : thumbLink && !thumbLinkValue.trim() ? "Remove Link" : "Save Link"}
                </button>
                {thumbLinkNote && <span className="bsaved">{thumbLinkNote}</span>}
              </div>
              {saveThumbLink.error && <p className="autherr">{errorMessage(saveThumbLink.error, "Couldn't save the link")}</p>}
            </>
          )}
          {/* Its column's place here, greyed, for any other post. */}
          {!isVideo && tableShows("finalThumbnail") && (
            <>
              <div className="msection-h unused">Final Thumbnail</div>
              <p className="unused-note">For video formats. Add one in Format to set it.</p>
            </>
          )}

          {/* No copy for these formats, a story's (direct instruction):
              their words are the Text on Image. Its place here, and Alt
              Text's, greyed (direct instruction, 9 Dec 2026). */}
          {!includesCopy && (
            <>
              <div className="msection-h unused">Copy</div>
              <p className="unused-note">These formats have no copy: their words are the Text on Image.</p>
              <div className="field unused">
                <label>Alt Text</label>
                <p className="unused-note">These formats have no alt text.</p>
              </div>
              {variantsUnused}
            </>
          )}
          {includesCopy && (
          <>
          {/* Folded away on a Review type (decided directly, 19 Dec 2026): the page
              arrives with its words in it; written here only when copy comes first. */}
          <FoldHead label={copyHeading} foldable={review} folded={folded("copy")} onToggle={() => toggleFold("copy")} />
          {!folded("copy") && (
          <>
          <p className="msection-d">
            {delivery === "continuous" ? "The words that go with it, saved as versions." : "The caption and on-post text, saved as versions."}
          </p>

          {copyVersions.length > 0 && (
            <div className="viewbar" style={{ marginBottom: 10 }}>
              {[...copyVersions].reverse().map((v) => (
                <VersionTab
                  key={v.version_no}
                  versionNo={v.version_no}
                  selected={viewedCopyVersion?.id === v.id}
                  onSelect={() => setViewingCopyVersionNo(v.version_no)}
                  onDelete={() => setDeleteTarget({ kind: "copy", id: v.id, versionNo: v.version_no })}
                />
              ))}
            </div>
          )}

          {!isViewingLatestCopy && viewedCopyVersion && (
            <>
              <p className="sub" style={{ marginBottom: 10 }}>
                An earlier version, read only. New copy builds on the latest, V{latestCopyVersion?.version_no}.
              </p>
              {copyFieldSpecs.map((spec) => (
                <div className="field" key={spec.key}>
                  <label>{spec.label}</label>
                  <p className="fd-d">{viewedCopyVersion.fields?.[spec.key] || "—"}</p>
                </div>
              ))}
            </>
          )}

          {isViewingLatestCopy && (
            <>

              {copyFieldSpecs.map((spec, i) => (
                <Fragment key={spec.key}>
                {/* The first field is where Copy's Pending lands; Alt Text's its own. */}
                <div className="field" data-focus={spec.key === "alt" ? "alt" : i === 0 ? "copy" : undefined} data-copy-field={spec.key}>
                  <label>{spec.label}</label>
                  {LONG_COPY_FIELDS.has(spec.key) ? (
                    <FitTextarea
                      className={spec.key === "caption" ? "bin tallbox" : "bin"}
                      rows={3}
                      value={draftFields[spec.key] ?? ""}
                      onChange={(e) => {
                        setDraftFields((prev) => ({ ...prev, [spec.key]: e.target.value }));
                        setCopySaveNote(null);
                      }}
                    />
                  ) : (
                    <input
                      className="bin one"
                      value={draftFields[spec.key] ?? ""}
                      onChange={(e) => {
                        setDraftFields((prev) => ({ ...prev, [spec.key]: e.target.value }));
                        setCopySaveNote(null);
                      }}
                    />
                  )}
                </div>
                {/* What was saved, proofread (phase121), under the last
                    field before Alt Text: the caption on a post, Call to
                    Action on an ad (direct instruction, 11 Dec 2026; it was
                    always under the first). */}
                {i === proofreadAfter && (
                <ProofreadList
                  versionId={latestCopyVersion?.id}
                  current={draftFields}
                  labels={Object.fromEntries(copyFieldSpecs.map((f) => [f.key, f.label]))}
                  running={proofreading(latestCopyVersion?.id)}
                  error={proofError(latestCopyVersion?.id)}
                  onFix={(key, text) => {
                    setDraftFields((prev) => ({ ...prev, [key]: text }));
                    setCopySaveNote(null);
                  }}
                />
                )}
                {spec.key === "caption" && copyFieldButton("caption", "Caption")}
                {spec.key === "alt" && copyFieldButton("alt", "Alt Text")}
                </Fragment>
              ))}
              {/* The table's Alt Text column has its place here, greyed for
                  a format without one (direct instruction, 9 Dec 2026). */}
              {!copyFieldSpecs.some((f) => f.key === "alt") && tableShows("altText") && (
                <div className="field unused">
                  <label>Alt Text</label>
                  <p className="unused-note">This format has no alt text.</p>
                </div>
              )}
              {/* A Meta ad's caption and headline variants, their table
                  columns' place here, greyed for any other format (the
                  window and the table always match). */}
              {!hasCopyVariants(formats) && tableShows("captionA") && variantsUnused}

              <div className="field btnrow">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {/* Greyed while there's nothing new to save (direct
                      instruction), as Save Text on Image and Save VO are.
                      With a version already saved and nobody's comments
                      on it, the choice of saving into it or as a new one
                      (phase113, direct instruction); with comments, only
                      a new one, so a comment stays on the words it was
                      about. */}
                  {latestCopyVersion && latestCopyCommentCount === 0 && (
                    <button
                      type="button"
                      className="btn sm primary"
                      disabled={updateCopy.isPending || saveCopy.isPending || !pendingCopyChange}
                      onClick={handleUpdateCopyOnly}
                    >
                      {updateCopy.isPending ? "Saving…" : `Save to V${latestCopyVersion.version_no}`}
                    </button>
                  )}
                  <button
                    type="button"
                    className={`btn sm${latestCopyVersion && latestCopyCommentCount === 0 ? "" : " primary"}`}
                    disabled={saveCopy.isPending || updateCopy.isPending || !pendingCopyChange}
                    onClick={handleSaveCopyOnly}
                  >
                    {saveCopy.isPending
                      ? "Saving…"
                      : latestCopyVersion
                        ? `Save as V${nextCopyVersionNo}`
                        : `Save Copy V${nextCopyVersionNo}`}
                  </button>
                  {copySaveNote && (
                    <span className={copySaveNote.startsWith("Saved") ? "bsaved" : "sub"}>{copySaveNote}</span>
                  )}
                </div>
                {/* Under the saves (direct instruction), so nobody closes
                    before the proofread is back. */}
                <p className="proof-wait">Once saved, give Frank a moment to proofread it.</p>
                {latestCopyVersion && latestCopyCommentCount > 0 && pendingCopyChange && (
                  <p className="hint">
                    V{latestCopyVersion.version_no} has {latestCopyCommentCount === 1 ? "a comment" : `${latestCopyCommentCount} comments`}, so
                    changes are saved as a new version.
                  </p>
                )}
                {updateCopy.error && <p className="autherr">{errorMessage(updateCopy.error, "Couldn't save to this version")}</p>}
              </div>

            </>
          )}
          </>
          )}
          </>
          )}

          {/* The project's own fields placed after Copy (phase206). */}
          {fieldsIn("content").length > 0 && (
            <>
              <div className="msection-h">Project Fields</div>
              <p className="msection-d">Saved with Save, or Save and Close.</p>
              {cxFields(fieldsIn("content"))}
            </>
          )}

          {uploadError && <p className="autherr">{uploadError}</p>}
        </div>
      )}

      {activeTab === "checks" && creativeId && (
        <div className="mtabbody">
          <div className="msection-h">
            {latestCopyVersion ? `Latest Copy Version ${latestCopyVersion.version_no}` : "Latest Copy Version"}
          </div>
          <p className="msection-d">The most recently saved copy — read only, edit it from the Content tab.</p>
          {!latestCopyVersion ? (
            <p className="msection-empty">No copy saved yet.</p>
          ) : (
            [
              ...copyFieldSpecs.map((spec) => ({ key: spec.key, label: spec.label })),
              { key: "__slides", label: "Text on Image" },
            ].map((spec) => {
              if (spec.key === "__slides") {
                const text = savedSlideText;
                return text.some((t) => t.trim()) ? (
                  <div className="field" key={spec.key}>
                    <label>{spec.label}</label>
                    {text.map((t, i) => (
                      <p className="fd-d" key={i}>
                        {slideCount ? <b>{`${frameNoun} ${i + 1}: `}</b> : null}
                        {t || "—"}
                      </p>
                    ))}
                  </div>
                ) : null;
              }
              const value = latestCopyVersion.fields?.[spec.key];
              return value ? (
                <div className="field" key={spec.key}>
                  <label>{spec.label}</label>
                  <p className="fd-d">{value}</p>
                </div>
              ) : null;
            })
          )}

          <div className="msection-h">WIIFM Direction</div>
          <p className="msection-d">
            What a reader actually gets from the latest copy — read only, regenerated every time copy is saved.
          </p>
          {refreshWiifmNote.isPending ? (
            <p className="sub">Updating…</p>
          ) : refreshWiifmNote.isError ? (
            <p className="autherr"><AiErrorText text={errorMessage(refreshWiifmNote.error, "Couldn't update the WIIFM direction")} /></p>
          ) : approachNotes.length > 0 ? (
            <div className="field">
              {approachNotes.map((note, i) => (
                <p className="fd-d" key={i}>
                  {note}
                </p>
              ))}
            </div>
          ) : latestCopyVersion && agencyId ? (
            // Copy is saved but the note wasn't written (the AI wasn't
            // reachable then, say): write it now.
            <p className="msection-empty">
              The copy is saved, but its WIIFM direction hasn&rsquo;t been written.{" "}
              <button type="button" className="badd" onClick={() => refreshWiifmNote.mutate(agencyId)}>
                Write It Now
              </button>
            </p>
          ) : (
            <p className="msection-empty">No WIIFM direction yet — save some copy to generate one.</p>
          )}

          {/* A Review type's artwork is made elsewhere: no creative checks. */}
          {(Object.keys(CHECK_LABELS) as CheckKind[]).filter((kind) => !review || (kind !== "creative" && kind !== "design")).map((kind) => (
            <Fragment key={kind}>
              <div className="msection-h" ref={kind === "brand" ? brandCheckRef : undefined} id={`check-${kind}`}>
                {CHECK_LABELS[kind]}
              </div>
              <p className="msection-d">{CHECK_SECTION_DESCRIPTIONS[kind]}</p>
              <CheckSection
                kind={kind}
                creativeId={creativeId}
                onDraft={
                  modelLabel
                    ? (message) => {
                        setChatStart(message);
                        setChatScope("copy");
                      }
                    : undefined
                }
                versionId={creativeVersions[0]?.id ?? null}
                hasArtwork={creativeVersions.length > 0}
                hasText={!isCreate && !!props.creative.slide_text?.some((t) => t.trim())}
                agencyId={agencyId}
                concept={concept}
                copyText={copyTextForCheck}
                referenceNotes={kind === "wiifm" ? agencyNotes : kind === "brand" ? clientNotesLabeled : []}
                attachments={kind === "wiifm" ? agencyPdfAttachments : kind === "brand" ? clientPdfAttachments : []}
                knowledgeLoading={kind === "wiifm" ? agencyKnowledgeLoading : clientKnowledgeLoading}
                projectId={projectId}
                copyVersionNo={latestCopyVersion?.version_no ?? null}
                videoKey={singleVideoKey}
              />
              {kind === "wiifm" && isVideo && (
                <>
                  <div className="msection-h">Check VO and Text on Image</div>
                  <p className="msection-d">
                    Whether the VO and the Text on Image communicate the same thing, side by side, with a note on
                    any mismatch in wording or in meaning. Checks what&rsquo;s written here now, saved or not.
                  </p>
                  <div className="field">
                    <button
                      type="button"
                      className="btn sm primary"
                      disabled={!voiceover.trim() || !voCheckTexts.some((t) => t.trim())}
                      onClick={() => setVoCheckOpen(true)}
                    >
                      Check VO and Text on Image
                    </button>
                    {(!voiceover.trim() || !voCheckTexts.some((t) => t.trim())) && (
                      <p className="msection-empty" style={{ marginTop: 6 }}>
                        {!voiceover.trim() && !voCheckTexts.some((t) => t.trim())
                          ? "Write the VO and the Text on Image on the Production tab first, then check them."
                          : !voiceover.trim()
                            ? "Write the VO on the Production tab first, then check it against the Text on Image."
                            : "Write the Text on Image on the Production tab first, then check it against the VO."}
                      </p>
                    )}
                  </div>
                </>
              )}
            </Fragment>
          ))}

          {/* A content calendar's month, not a Project's run of pages or
              emails (19 Dec 2026). */}
          {delivery !== "continuous" && (
          <>
          <div className="msection-h">Check the Month</div>
          <p className="msection-d">
            Frank reviews the direction of {checkMonth ? monthLabel(checkMonth) : "this month"}&rsquo;s posts in this project as a
            whole, against the client&rsquo;s Knowledge and the month&rsquo;s strategy: what they carry, what they miss, the mix,
            and where to take the rest of the month. Reads the posts&rsquo; words, not their artwork. Your team shares the last
            review.
          </p>
          <div className="field">
            <button type="button" className="btn sm primary" disabled={!checkMonth} onClick={() => setMonthCheckOpen(true)}>
              Check the Month
            </button>
          </div>
          </>
          )}
        </div>
      )}

    </Modal>
    {monthCheckOpen && checkMonth && (
      <MonthCheckWindow
        projectId={projectId}
        month={checkMonth}
        creativeId={creativeId!}
        agencyId={agencyId}
        onClose={() => setMonthCheckOpen(false)}
      />
    )}
    {voCheckOpen && creativeId && (
      <VoCheckWindow
        creativeId={creativeId}
        vo={voiceover}
        texts={voCheckTexts}
        noun={frameNoun}
        onClose={() => setVoCheckOpen(false)}
      />
    )}
    {/* Someone else saved this post while it was open (phase82). */}
    {conflict && (
      <Modal
        hideCloseButton
        size="sm"
        title="Changed While You Were Editing"
        onClose={() => setConflict(null)}
        footer={
          <>
            <button type="button" className="btn" onClick={() => setConflict(null)}>
              Cancel
            </button>
            <button type="button" className="btn" onClick={() => keepTheirs(conflict)}>
              Keep Theirs
            </button>
            <button
              type="button"
              className="btn primary"
              disabled={updateBrief.isPending}
              onClick={() => void handleSaveBrief({ overBase: conflict.theirs.updatedAt })}
            >
              Use Mine
            </button>
          </>
        }
      >
        <p className="sub">
          {conflict.byName ?? "Someone"} saved this {word.lower} at{" "}
          {new Date(conflict.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false })}, after you
          opened it.
        </p>
        {(() => {
          const changed = opened ? briefChanges(opened, conflict.theirs, teamMembers) : [];
          return changed.length ? (
            <ul className="confirm-list">
              {changed.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
          ) : null;
        })()}
        <p className="sub" style={{ marginTop: 8 }}>
          Keep Theirs takes their changes and keeps the rest of yours, ready to save. Use Mine saves yours over theirs.
        </p>
      </Modal>
    )}
    {closeAsk === "unsaved" && (
      <ConfirmDialog
        title="Close Without Saving?"
        message={`the artwork you added isn't saved yet. If you close now, it won't be added as version ${nextCreativeVersionNo}.`}
        confirmLabel="Close Without Saving"
        onConfirm={() => {
          setCloseAsk(null);
          onClose();
        }}
        onClose={() => setCloseAsk(null)}
      />
    )}
    {closeAsk === "draft" && (
      <ConfirmDialog
        title={`Discard This ${word.one}?`}
        message={`this ${word.one.toLowerCase()} isn't created yet. If you close now, what you've entered will be lost.`}
        confirmLabel="Discard"
        cancelLabel="Keep Editing"
        onConfirm={() => {
          setCloseAsk(null);
          onClose();
        }}
        onClose={() => setCloseAsk(null)}
      />
    )}
    {closeAsk === "parts" && (
      <ConfirmDialog
        title="Close Without Saving?"
        message={`${listInWords(unsavedParts)} ${unsavedParts.length === 1 ? "isn't" : "aren't"} saved yet. If you close now, the changes will be lost.`}
        confirmLabel="Close Without Saving"
        cancelLabel="Keep Editing"
        onConfirm={() => {
          setCloseAsk(null);
          onClose();
        }}
        onClose={() => setCloseAsk(null)}
      />
    )}
    {closeAsk === "proofreading" && (
      <ConfirmDialog
        title={runProofread.isPending ? "Still Proofreading" : "Proofreading Done"}
        message={
          runProofread.isPending
            ? "Frank is still proofreading. Keep this window open until the suggestions are in, then close."
            : "Frank has finished proofreading. Close now, or stay to look over the suggestions."
        }
        // Done while this was open: closing the post is one click away.
        cancelLabel="Stay"
        confirmLabel={`Close ${word.one}`}
        tone="primary"
        onConfirm={
          runProofread.isPending
            ? undefined
            : () => {
                setCloseAsk(null);
                onClose();
              }
        }
        onClose={() => setCloseAsk(null)}
      />
    )}
    {closeAsk === "saving" && (
      <ConfirmDialog
        title="Still Saving"
        message={`version ${nextCreativeVersionNo} is still being saved. Keep this window open until it says it's saved, then close.`}
        onClose={() => setCloseAsk(null)}
      />
    )}
    {formatWarning && (
      <ConfirmDialog
        title="Remove uploaded creatives?"
        message="changing the format will remove all uploaded creatives — every artwork version, its files, and any comments on them. This can't be undone."
        details={formatWarning}
        confirmLabel="Change Format and Remove"
        pendingLabel="Removing…"
        isPending={clearArtwork.isPending || updateBrief.isPending}
        error={clearArtwork.error}
        errorFallback="Couldn't remove the artwork"
        onConfirm={() => confirmFormatChange().catch(() => {})}
        onClose={() => {
          setFormatWarning(null);
          clearArtwork.reset();
        }}
      />
    )}
    {prodDeleteTarget && (
      <ConfirmDialog
        title={`Delete ${PROD_NAMES[prodDeleteTarget.field]} Version ${prodDeleteTarget.versionNo}?`}
        message={`Version ${prodDeleteTarget.versionNo} of the ${PROD_NAMES[prodDeleteTarget.field]} will be gone for good. The other versions keep their numbers.${
          prodDeleteTarget.id === latestProd(prodDeleteTarget.field)?.id
            ? (prodVersions?.[prodDeleteTarget.field].length ?? 0) > 1
              ? ` It's the latest, so the ${word.lower} goes back to the one before it.`
              : ` It's the only one, so the ${word.lower} will have none.`
            : ""
        } This can't be undone.`}
        confirmLabel="Delete Version"
        pendingLabel="Deleting…"
        isPending={deleteProd.isPending}
        error={deleteProd.error}
        errorFallback="Couldn't delete this version"
        onConfirm={() => confirmDeleteProd().catch(() => {})}
        onClose={() => {
          setProdDeleteTarget(null);
          deleteProd.reset();
        }}
      />
    )}
    {deleteTarget && (
      <ConfirmDialog
        title={`Delete ${deleteTarget.kind === "creative" ? "Creative" : "Copy"} Version ${deleteTarget.versionNo}?`}
        message={
          deleteTargetComments > 0
            ? `this version has ${deleteTargetComments} comment${deleteTargetComments === 1 ? "" : "s"}, so it can't be deleted. Only a version nobody has commented on can be.`
            : `Version ${deleteTarget.versionNo} of the ${deleteTarget.kind === "creative" ? "artwork" : "copy"} will be gone for good. The other versions keep their numbers. This can't be undone.`
        }
        confirmLabel="Delete Version"
        pendingLabel="Deleting…"
        isPending={deleteVersion.isPending}
        error={deleteVersion.error}
        errorFallback="Couldn't delete this version"
        onConfirm={deleteTargetComments > 0 ? undefined : () => confirmDeleteVersion().catch(() => {})}
        onClose={() => {
          setDeleteTarget(null);
          deleteVersion.reset();
        }}
      />
    )}
    {designOpen && (
      <DesignDirection
        creativeId={creativeId}
        newPost={creativeId ? null : { projectId, name: name.trim(), formats, images: pendingRefImages }}
        unsavedRuns={unsavedRuns}
        onUnsavedRunsChange={setUnsavedRuns}
        postName={name || (isCreate ? `New ${word.lower}` : props.creative.name)}
        clientId={clientId ?? null}
        concept={concept}
        referenceUrls={tidyReferences(referenceUrls)}
        slideCount={slideCount}
        frameNoun={frameNoun}
        isVideo={isVideo}
        notes={draftNotes}
        voiceover={isVideo ? voiceover : ""}
        copy={copyFieldSpecs.map((f) => ({ label: f.label, text: draftFields[f.key] ?? "" })).filter((c) => c.text.trim())}
        notesHome={
          slideCount
            ? `Notes for Designer, overall and by ${frameNoun.toLowerCase()}, saved with their own button`
            : "Notes for Designer, saved with their own button"
        }
        onUse={(d: DesignDirectionOption | null, guardrails?: DesignDirectionBody["guardrails"]) => {
          if (!d) {
            // Added pressed again: the notes go back to what they were.
            if (notesBefore) {
              setOverallDraft(notesBefore.overall);
              setSlideNotesDraft(notesBefore.slides);
            }
            setNotesBefore(null);
            return;
          }
          if (!notesBefore) setNotesBefore({ overall: designerNotes, slides: slideNotes });
          // Into Notes for Designer (direct instruction: one place, not a
          // separate Design Direction box): the direction and its
          // guardrails overall, each slide's line into its own.
          setOverallDraft(directionAsDesignNote(d, guardrails ?? { format: [], client: [], avoid: [] }));
          if (slideCount && d.slides.length) setSlideNotesDraft(slideFields(d.slides, slideCount));
        }}
        onClose={() => setDesignOpen(false)}
      />
    )}
    {chatScope && creativeId && (
      <CopyChat
        scope={chatScope}
        startWith={chatScope === "copy" ? (chatStart ?? undefined) : undefined}
        creativeId={creativeId}
        designerNotes={draftNotes}
        postName={name || (isCreate ? `New ${word.lower}` : props.creative.name)}
        clientId={clientId ?? null}
        fields={
          chatScope === "production"
            ? [...(isVideo ? [THUMB_TEXT_FIELD, VO_FIELD] : []), ...slideTextFields(slideCount)]
            : copyFieldSpecs
        }
        currentFields={
          chatScope === "production"
            ? {
                ...(isVideo ? { [THUMB_TEXT_FIELD.key]: thumbText, [VO_FIELD.key]: voiceover } : {}),
                ...slideTextAsFields(slideFields(slideText, slideCount)),
              }
            : draftFields
        }
        onUse={(fields) => {
          if (chatScope === "production") {
            // Into the Thumbnail Text on Image, the VO and each slide's
            // Text on Image.
            if (THUMB_TEXT_FIELD.key in fields) {
              setThumbText(fields[THUMB_TEXT_FIELD.key]);
            }
            if (VO_FIELD.key in fields) {
              setVoiceover(fields[VO_FIELD.key]);
            }
            setSlideText((prev) => applySlideDraft(slideFields(prev, slideCount), fields));
            return;
          }
          // Content's: the copy fields.
          setDraftFields((prev) => ({ ...prev, ...fields }));
          setCopySaveNote(null);
        }}
        before={chatBefore}
        onBeforeChange={setChatBefore}
        onClose={() => {
          setChatScope(null);
          setChatStart(null);
        }}
      />
    )}
    </>
  );
}

// The Production fields' names, for deleting a version (phase158).
const PROD_NAMES: Record<ProductionField, string> = {
  voiceover: "VO",
  slide_text: "Text on Image",
  thumbnail_text: "Thumbnail Text on Image",
};

// A version tab with a small X at its top right on hover (or keyboard
// focus) — the X has its own hover — that asks to delete the version.
// A Brief section's heading: on a Review type, a button that folds the
// section away (folded to begin with) or opens it.
function FoldHead({ label, foldable, folded, onToggle }: { label: string; foldable: boolean; folded: boolean; onToggle: () => void }) {
  if (!foldable) return <div className="msection-h">{label}</div>;
  return (
    <button type="button" className="msection-h msection-fold" aria-expanded={!folded} onClick={onToggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
      {label}
      {folded && <span className="opt">(optional)</span>}
    </button>
  );
}

function VersionTab({
  versionNo,
  selected,
  onSelect,
  onDelete,
}: {
  versionNo: number;
  selected: boolean;
  onSelect: () => void;
  // No delete for versions that can't be (Notes for Designer's).
  onDelete?: () => void;
}) {
  return (
    <span className="vtabwrap">
      <button type="button" role="tab" className="vtab" aria-selected={selected} onClick={onSelect}>
        V{versionNo}
      </button>
      {onDelete && (
      <button
        type="button"
        className="vtab-x"
        title={`Delete Version ${versionNo}`}
        aria-label={`Delete Version ${versionNo}`}
        onClick={onDelete}
      >
        <svg viewBox="0 0 24 24">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </button>
      )}
    </span>
  );
}

const capitalised = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// "the copy", "the copy and the Concept", "the copy, the References and
// the Concept".
function listInWords(parts: string[]): string {
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}
