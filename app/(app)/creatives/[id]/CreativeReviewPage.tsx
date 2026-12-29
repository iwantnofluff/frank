"use client";

import { useProjectTypes } from "@/hooks/use-project-types";
import { typeWorkflow } from "@/lib/project-type-columns";
import Link from "next/link";
import { itemWord } from "@/lib/item-word";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCreative } from "@/hooks/use-creative";
import { useStarted } from "@/hooks/use-started";
import { VersionsMenu } from "@/components/creative-review/VersionsMenu";
import { useCreativeVersions, versionSlides } from "@/hooks/use-creative-versions";
import { dayMonth, ARTWORK_KEEP_DAYS } from "@/lib/artwork-removal";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useLiveUpdates } from "@/hooks/use-live-updates";
import { useClientLogoUrl } from "@/hooks/use-client-logo-url";
import { aspectRatioCss, copyFieldsFor, copySummaryParts, formatRatio, hasVideoFormat, opensFullInPhone, isStoryFormat, postFormats, postSize, artworkNoun, variantCountsOf, hasCopyVariants } from "@/lib/formats";
import { CopyFieldsPreview } from "@/components/creative-review/CopyFieldsPreview";
import { useCopyVersions } from "@/hooks/use-copy-versions";
import { useArtworkUrl, usePreloadAssets } from "@/hooks/use-asset-signed-url";
import { useComments, useLiveComments } from "@/hooks/use-comments";
import { useMyMembership } from "@/hooks/use-my-membership";
import { useTeamMembers } from "@/hooks/use-team-members";
import { slideFrames } from "@/lib/slide-frames";
import { VIDEO_FRAME_TOLERANCE } from "@/lib/annotations";
import {
  commentTime,
  isHighlightAnchor,
  isTimeAnchor,
  isPinAnchor,
  isRegionAnchor,
  type CommentDraft,
  type HighlightAnchor,
  type PinAnchor,
  type RegionAnchor,
} from "@/lib/annotations";
import { BriefPanel } from "@/components/creative-review/BriefPanel";
import { ChecksPanel } from "@/components/creative-review/ChecksPanel";
import { ALL_SECTIONS, type ReviewSection } from "@/components/creative-review/ReviewNav";
import { SectionRail } from "@/components/creative-review/SectionRail";
import { FeedPreviewGrid } from "@/components/creative-review/FeedPreviewGrid";
import { PhoneFrame } from "@/components/creative-review/PhoneFrame";
import { useSaveThumbnail, useThumbnailVersions } from "@/hooks/use-thumbnails";
import { FrameDialog } from "@/components/creative-review/FrameDialog";
import { useProductionVersions } from "@/hooks/use-production-versions";
import { ScrollHint } from "@/components/creative-review/ScrollHint";
import { PNAV_CURRENT_H, PostNeighbours } from "@/components/creative-review/PostNeighbours";
import { VariantSelects, restoreVideos, shownVariantKeys, variantFields } from "@/components/creative-review/VariantPicker";
import { useClientInstagramFeed } from "@/hooks/use-instagram";
import { CommentsPanel } from "@/components/creative-review/CommentsPanel";
import { CommentsRail, useCommentsHidden, useCommentsShortcut, setCommentsHidden } from "@/components/review/CommentsToggle";
import { AnnotationLayer, type ToolMode } from "@/components/creative-review/AnnotationLayer";
import { NoArtwork } from "@/components/creative-review/NoArtwork";
import { CarouselNav } from "@/components/creative-review/CarouselNav";
import { VideoPlayer, type FrameApi, type TimelineMarker } from "@/components/creative-review/VideoPlayer";
import { QuickCommentBar, QuickCommentButton, QuickCommentContext } from "@/components/review/QuickComment";
import { CaptionHighlighter } from "@/components/creative-review/CaptionHighlighter";
import { useProjectPresence } from "@/hooks/use-project-presence";
import { PresenceAvatars, firstName } from "@/components/app-shell/PresenceAvatars";
import { STAGE, exceptionLabel, stageColor, stageLabel } from "@/lib/stage-labels";
import { useProjectStatuses } from "@/hooks/use-stage-statuses";
import { StagePillMenu } from "@/components/project/StagePillMenu";
import { statusOptions } from "@/lib/project-statuses";
import { useAssetLink } from "@/hooks/use-asset-links";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { MobilePost } from "@/components/creative-review/MobilePost";
import { CommentCountJump } from "@/components/review/mobile-gestures";
import { PlatformPost } from "@/components/creative-review/PlatformPost";
import { LowResNote } from "@/components/creative-review/LowRes";
import { postTemplate, tabletOrientation } from "@/lib/post-templates";
import { publishDate } from "@/lib/publish-date";
import { isOverdue, isPastDue } from "@/lib/post-live";
import { FinalThumbnail, OpenAsset } from "@/components/project/OpenAsset";
import { lazyWindow } from "@/components/ui/lazyWindow";
import { useWarmUp } from "@/components/ui/useWarmUp";
import { safeZoneKind } from "@/lib/safe-zones";

// Edit and Share open on a click: loaded then, not with the page (and
// warmed once the page settles, so they still open at once).
const CreativeModal = lazyWindow(() => import("@/components/creative-review/CreativeModal").then((m) => m.CreativeModal));
const ShareModal = lazyWindow(() => import("@/components/creative-review/ShareModal").then((m) => m.ShareModal));
const WINDOWS = [CreativeModal.preload, ShareModal.preload];
// A client's sections: no Checks (direct instruction, 26 Nov 2026).
// No Checks among the sections, for now, for anyone (direct instruction,
// 1 Dec 2026; a client never had it). The checks stay in the Edit window's
// Checks tab.
const SECTIONS = ALL_SECTIONS.filter((s) => s.id !== "checks");

// How close, in seconds, the paused moment has to be to a pin's for it to
// show on the frame — about a frame or two either side.


export function CreativeReviewPage({ id }: { id: string }) {
  useWarmUp(WINDOWS);
  const router = useRouter();
  const {
    data: creative,
    isLoading: creativeLoading,
    isError: creativeError,
  } = useCreative(id);
  const { data: projectTypes } = useProjectTypes();
  const { data: creativeVersions } = useCreativeVersions(id);
  // The client's Instagram, once connected (phase54): the Content post
  // shows its real picture and username, as the Feed Preview does (the
  // same cached query).
  const { data: igPages } = useClientInstagramFeed(creative?.projects?.client_id ?? null);
  const igFirst = igPages?.pages[0];
  const igProfile = igFirst?.status === "ok" ? igFirst.feed.profile : null;
  const { data: copyVersions } = useCopyVersions(id);
  // Known once the page has started: the app's bars can know it sooner, and
  // the page has to begin as the server drew it.
  const started = useStarted();
  const mine = useMyMembership(creative?.agency_id);
  const membership = started ? mine.data : undefined;
  const membershipLoading = !started || mine.isLoading;
  const { data: teamMembers } = useTeamMembers(creative?.agency_id);
  const isStaff = membership ? membership.client_id === null : false;
  // Its status within its stage (phase123, every stage since phase151),
  // the team's only.
  const { data: projectStatuses } = useProjectStatuses(creative?.project_id, isStaff);
  const { data: assetLink } = useAssetLink(id, isStaff);
  // Its final thumbnail's (phase198), under Final Asset (direct
  // instruction, 7 Dec 2026).
  const { data: thumbLink } = useAssetLink(id, isStaff, "thumbnail");
  const phone = usePhoneScreen();
  // The phone full size over the page (direct instruction); Esc closes it.
  const [expanded, setExpanded] = useState(false);
  // Safe Zones over a vertical post (direct instruction): the team's
  // switch, in Fullscreen only (reported directly: the post as it was, the
  // zones once it's full size); off until turned on, kept while the post
  // is open.
  const [safeZonesOn, setSafeZonesOn] = useState(false);
  // A Reel's crop in the feed (its middle 1080×1440, from the user's guide):
  // its own switch beside Safe Zones.
  const [feedCropOn, setFeedCropOn] = useState(false);
  // The comments beside the phone in Fullscreen (direct instruction: to
  // write them there too), shown until hidden, kept while the post is open.
  // Another of the post's formats picked to show it as (FormatSwitch).
  const [viewFormat, setViewFormat] = useState<string | null>(null);
  useEffect(() => {
    if (!expanded) return;
    const escape = (e: KeyboardEvent) => {
      // The frame window closes first, on its own; Esc in the comments
      // (a half-written comment, the @ list) is theirs.
      if (e.key === "Escape" && !document.querySelector(".framedlg") && !(e.target instanceof Element && e.target.closest(".cmts"))) setExpanded(false);
    };
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [expanded]);
  // The active stage's pill is its status's dropdown (3a, 3b…), for the
  // team, where the stage has statuses.
  const pillOptions = isStaff && creative && !creative.exception ? statusOptions(projectStatuses, creative.stage) : [];
  // Everyone on the post (phase87), in the order picked.
  const teamNames = (creative?.team_user_ids ?? []).map(
    (uid) => teamMembers?.find((m) => m.user_id === uid)?.user?.name ?? "Someone",
  );
  // Independent selections: picking a copy version never touches which
  // artwork version is showing, and vice versa (frank-schema.docx —
  // "Versions are independent").
  const [creativeVersionId, setCreativeVersionId] = useState<string | null>(
    null,
  );
  const [copyVersionId, setCopyVersionId] = useState<string | null>(null);
  // The picker(s) a comment's version was just shown in, lit for a moment.
  const [flash, setFlash] = useState<{ which: ("creative" | "copy" | "toi" | "vo")[]; at: number } | null>(null);
  useEffect(() => {
    if (!flash) return;
    const t = setTimeout(() => setFlash(null), 2200);
    return () => clearTimeout(t);
  }, [flash]);
  const [shareOpen, setShareOpen] = useState(false);
  // A Meta ad's caption and headline shown in the phone, picked in
  // Versions (VariantSelects): A to start.
  const [captionVariant, setCaptionVariant] = useState("primary");
  const [headlineVariant, setHeadlineVariant] = useState("headline");
  // A new post in the same project, from here (direct instruction): the
  // window only, not the table's Row option.
  // null = closed. CreativeModal replaced the separate Upload or Edit /
  // Draft from Brief entry points with one window — this just remembers
  // which tab it should open on for whichever button was clicked.
  const [creativeModalTab, setCreativeModalTab] = useState<"brief" | "upload" | "checks" | null>(null);
  // Opened from the Brief's Add Concept: the cursor in the Concept.
  const [atConcept, setAtConcept] = useState(false);
  // A saved check to show (phase174: Share to Slack's link,
  // ?edit=checks&check=brand|month&month=YYYY-MM-01).
  const [openCheck, setOpenCheck] = useState<{ kind: "brand" | "month"; month: string | null } | null>(null);
  // A video's thumbnail (phase118): the version picked, else the latest
  // with a file, shown as the video's cover.
  const { data: thumbnailVersions } = useThumbnailVersions(id);
  // The latest with a file, for Final Thumbnail with no link saved.
  const latestThumb = thumbnailVersions?.find((v) => v.asset)?.asset ?? null;
  const [thumbnailId, setThumbnailId] = useState<string | null>(null);
  const activeThumbnail =
    thumbnailVersions?.find((v) => v.id === thumbnailId) ?? thumbnailVersions?.find((v) => v.asset) ?? null;
  const { data: thumbnailUrl } = useArtworkUrl(activeThumbnail?.asset?.storage_key);
  // A paused frame as the next thumbnail (direct instruction), from the
  // video's bar; saved as uploading one is.
  const saveThumbnail = useSaveThumbnail(id, creative?.agency_id ?? "");
  const latestThumbnailNo = thumbnailVersions?.[0]?.versionNo ?? 0;
  const thumbFromFrame = isStaff && !!creative?.agency_id && hasVideoFormat(postFormats(creative ?? { format: null, formats: null }));
  const [frameApi, setFrameApi] = useState<FrameApi | null>(null);
  const [frameToUse, setFrameToUse] = useState<{ url: string; file: File; t: number } | null>(null);
  const [frameError, setFrameError] = useState<string | null>(null);
  async function pickFrame() {
    if (!frameApi?.paused) return;
    setFrameError(null);
    try {
      const { file, t } = await frameApi.capture();
      setFrameToUse({ url: URL.createObjectURL(file), file, t });
    } catch (e) {
      setFrameError(e instanceof Error ? e.message : "This frame couldn't be copied.");
    }
  }
  // The Text on Image's and VO's versions (phase161, direct instruction):
  // the team's only, as their versions are, picked beside Creative and Copy
  // while the placeholder shows their words. Else the latest.
  const { data: prodVersions } = useProductionVersions(isStaff ? id : null);
  const [toiVersionId, setToiVersionId] = useState<string | null>(null);
  const [voVersionId, setVoVersionId] = useState<string | null>(null);
  const toiVersions = prodVersions?.slide_text ?? [];
  const voVersions = prodVersions?.voiceover ?? [];
  const activeToi = toiVersions.find((v) => v.id === toiVersionId) ?? toiVersions[0] ?? null;
  const activeVo = voVersions.find((v) => v.id === voVersionId) ?? voVersions[0] ?? null;
  // A tip's See it in Action (lib/tips.ts): ?edit=upload opens the Edit
  // window at Content, for the team, once. ?edit=checks&check=… (a check
  // shared to Slack, phase174) opens it at Checks on the saved check.
  const params = useSearchParams();
  // Opened from the Concept Generator's In the Table (direct instruction,
  // 5 Dec 2026): the way back is there, on that journey only.
  const fromConcepts = params.get("from") === "concepts";
  const askedEdit = params.get("edit");
  const askedCheck = params.get("check");
  const askedMonth = params.get("month");
  const [editAsked, setEditAsked] = useState(false);
  if (!editAsked && isStaff && creative && (askedEdit === "upload" || askedEdit === "brief" || askedEdit === "checks")) {
    setEditAsked(true);
    setCreativeModalTab(askedEdit);
    if (askedEdit === "checks" && (askedCheck === "brand" || askedCheck === "month")) {
      setOpenCheck({ kind: askedCheck, month: askedMonth?.match(/^\d{4}-\d{2}-01$/) ? askedMonth : null });
    }
  }
  useEffect(() => {
    if (!editAsked) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("edit")) return;
    url.searchParams.delete("edit");
    url.searchParams.delete("check");
    url.searchParams.delete("month");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [editAsked]);
  // Who else on the team is on this post, and editing it (phase82, direct
  // instruction): the project's room, saying I'm here and whether my Edit
  // window is open.
  const present = useProjectPresence(
    creative?.project_id,
    { viewing: id, editing: !!creativeModalTab },
    !!membership && membership.client_id === null,
  );
  const hereToo = present.filter((p) => p.viewing === id);
  const editingNow = hereToo.filter((p) => p.editing).map((p) => p.name);
  const [toolMode, setToolMode] = useState<ToolMode>(null);
  // A pin, area or words placed on this post, waiting in the comment box
  // for what it's about (direct instruction: no small box of its own).
  const [placed, setPlaced] = useState<{ postId: string; draft: CommentDraft } | null>(null);
  const draft = placed?.postId === id ? placed.draft : null;
  const place = (d: CommentDraft) => {
    // Nowhere to say it while a client's comments are hidden.
    if (!showComments) return;
    setPlaced({ postId: id, draft: d });
    setToolMode(null);
  };
  // Which of Brief/Content/Checks/Feed Preview the canvas shows — replaced
  // the three independent accordions (Brief/Content/Checks could each be
  // open at once) with a single selection, per direct instruction.
  // A post still in Concept with no artwork or copy opens on its Brief
  // (direct instruction: the concept is what's there to approve); else
  // Content. Once someone picks a section, theirs.
  const [pickedSection, setActiveSection] = useState<ReviewSection | null>(null);
  const bareConcept =
    creative?.stage === STAGE.concept && creativeVersions?.length === 0 && copyVersions?.length === 0;
  // A Feed only for social content (direct instruction, 19 Dec 2026): a
  // post with a format shown in a phone, not a web page, an email, a
  // listing or print.
  const feedShown = !!creative && postFormats(creative).some((f) => postTemplate(f).device === "phone");
  const picked = pickedSection === "feed" && !feedShown ? null : pickedSection;
  const activeSection: ReviewSection = picked ?? (bareConcept ? "brief" : "content");
  // Feed Preview → Content linking: the same creative just switches section
  // (no navigation needed), a different one is a real route change — this
  // page is scoped to one creative's id, so there's no other way to show it.
  function selectFeedCreative(clickedId: string) {
    if (clickedId === id) {
      setActiveSection("content");
    } else {
      router.push(`/creatives/${clickedId}`);
    }
  }
  const [highlightedCommentId, setHighlightedCommentId] = useState<
    string | null
  >(null);

  // Shared with CommentsPanel via the same query cache (identical key), so
  // clicking a marker here and clicking a comment there both read and write
  // the same "which thread is highlighted" state.
  const { data: fetchedComments } = useComments(id);
  // A client sees the comments only while the post is in Concept or Client
  // Review (direct instruction, 26 Nov 2026): no panel, pins or timeline
  // marks at the other stages. Hidden until we know who's looking, so a
  // client never glimpses them. The database holds them to it as well
  // (phase168).
  const showComments =
    !!membership && (membership.client_id === null || creative?.stage === STAGE.concept || creative?.stage === STAGE.review);
  const allComments = showComments ? fetchedComments : [];
  // Folded away on a computer (CommentsToggle), to the open count; never
  // on a phone, where they're under the post.
  const commentsHidden = useCommentsHidden();
  // Fullscreen too, the same button and tab (direct instruction, 5 Dec
  // 2026), in place of its own Hide Comments; but it opens with them
  // hidden every time (direct instruction), showing them there for that
  // visit only, the page keeping its own choice.
  const canHideComments = showComments && !phone;
  const [fsShown, setFsShown] = useState(false);
  const [wasExpanded, setWasExpanded] = useState(expanded);
  if (wasExpanded !== expanded) {
    setWasExpanded(expanded);
    setFsShown(false);
  }
  const cmtsHidden = canHideComments && (expanded ? !fsShown : commentsHidden);
  const openComments = (allComments ?? []).filter((c) => !c.parent_id && !c.resolved_at).length;
  const toggleFs = () => setFsShown((on) => !on);
  useCommentsShortcut(canHideComments, expanded ? toggleFs : undefined);
  const clientLogoUrl = useClientLogoUrl(creative?.projects?.client_id);
  // A comment made anywhere, on any device, shows here at once (direct
  // instruction): the panel, the pins and the counts all read this.
  // Shown the moment it arrives, then reloaded (direct instruction).
  useLiveComments(id);
  // And the post itself, changed by someone else (phase82): its brief, stage
  // and Text on Image show at once.
  useLiveUpdates(`creative:${id}`, [{ table: "creatives", filter: `id=eq.${id}` }], [["creative", id]]);

  const activeCreativeVersion =
    creativeVersions?.find((v) => v.id === creativeVersionId) ??
    creativeVersions?.[0] ??
    null;
  const activeCopyVersion =
    copyVersions?.find((v) => v.id === copyVersionId) ??
    copyVersions?.[0] ??
    null;
  // An earlier version showing (newest first in each list): Old Version in
  // red above the phone, and in its picker (direct instruction).
  const oldCreative = !!activeCreativeVersion && !!creativeVersions?.length && activeCreativeVersion.id !== creativeVersions[0].id;
  const oldCopy = !!activeCopyVersion && !!copyVersions?.length && activeCopyVersion.id !== copyVersions[0].id;

  // A carousel's slides (a single upload is one slide). The arrows move
  // between them, one place per slide even if one is still empty; a new
  // version starts again at the first.
  const slides = versionSlides(activeCreativeVersion);
  // How long the client keeps Approved artwork (phase70), for the note once
  // it's been removed. The note before removal is on the review link only
  // (direct instruction).
  const { data: clientPrefs } = useClientPreferences(creative?.projects?.client_id);
  const keepDays = clientPrefs?.artwork_keep_days ?? ARTWORK_KEEP_DAYS;
  const frames = slideFrames(slides, creative?.slide_count);
  const [slideIndex, setSlideIndex] = useState(0);
  // Which way the last arrow went, so the next slide slides in from that side.
  const [slideDir, setSlideDir] = useState<"next" | "prev" | null>(null);
  function goToSlide(i: number) {
    setSlideDir(i > frameIndex ? "next" : "prev");
    setSlideIndex(i);
    setVideoMoment(null);
  }
  const [slideFor, setSlideFor] = useState(activeCreativeVersion?.id);
  if (slideFor !== activeCreativeVersion?.id) {
    setSlideFor(activeCreativeVersion?.id);
    // A different version starts at its first slide — but not the first
    // version arriving: a carousel's slides show (empty) before it loads,
    // and one already moved to stays put.
    if (slideFor !== undefined) {
      setSlideIndex(0);
      setSlideDir(null);
    }
  }
  const frameIndex = Math.min(slideIndex, Math.max(frames.length - 1, 0));
  const currentSlide = frames[frameIndex] ?? null;
  const slidePosition = frameIndex + 1;

  // Its original where the frame is larger than a phone (a web page, an
  // email, an iPad's work), the lighter copy looking soft there (reported
  // directly, 20 Dec 2026); a phone's lighter copy is sharp at its size.
  const shownLarge =
    !!creative &&
    (postFormats(creative).some((f) => postTemplate(f).device !== "phone") ||
      (postFormats(creative).length === 0 && creative.projects?.delivery === "continuous"));
  const { data: signedUrl, isLoading: signing } = useArtworkUrl(currentSlide?.asset.storage_key, shownLarge);
  // Every slide's ahead; the large ones, only those either side of this one.
  usePreloadAssets(
    slides
      .filter((s) => s.asset.mime_type.startsWith("image/") && (!shownLarge || Math.abs(s.position - slidePosition) <= 1))
      .map((s) => s.asset.storage_key),
    shownLarge,
  );

  // A video (phase34): the paused moment new comments are attached to, and
  // a request to jump to a comment's moment.
  const [videoMoment, setVideoMoment] = useState<number | null>(null);
  const [videoSeek, setVideoSeek] = useState<{ t: number; nonce: number } | null>(null);

  // Picking a comment on another slide moves to that slide; one made
  // at a moment in a video goes to that moment.
  function highlightComment(commentId: string | null) {
    setHighlightedCommentId(commentId);
    // A pin picked with the comments folded away brings them back.
    if (commentId && cmtsHidden) {
      if (expanded) setFsShown(true);
      else setCommentsHidden(false);
    }
    const picked = (allComments ?? []).find((c) => c.id === commentId);
    // Made on another version: that version shows, its picker lit up for a
    // moment (direct instruction). Not for a client, who sees only the
    // latest (direct instruction, 26 Nov 2026).
    const lit: ("creative" | "copy" | "toi" | "vo")[] = [];
    if (isStaff && picked?.creative_version_id && picked.creative_version_id !== activeCreativeVersion?.id && creativeVersions?.some((v) => v.id === picked.creative_version_id)) {
      setCreativeVersionId(picked.creative_version_id);
      lit.push("creative");
    }
    if (isStaff && picked?.copy_version_id && picked.copy_version_id !== activeCopyVersion?.id && copyVersions?.some((v) => v.id === picked.copy_version_id)) {
      setCopyVersionId(picked.copy_version_id);
      lit.push("copy");
    }
    if (isStaff && picked?.slide_text_version_id && picked.slide_text_version_id !== activeToi?.id && toiVersions.some((v) => v.id === picked.slide_text_version_id)) {
      setToiVersionId(picked.slide_text_version_id);
      lit.push("toi");
    }
    if (isStaff && picked?.voiceover_version_id && picked.voiceover_version_id !== activeVo?.id && voVersions.some((v) => v.id === picked.voiceover_version_id)) {
      setVoVersionId(picked.voiceover_version_id);
      lit.push("vo");
    }
    if (lit.length) setFlash({ which: lit, at: Date.now() });
    const anchor = picked?.anchor;
    const at = commentTime(anchor);
    if (at !== null) setVideoSeek({ t: at, nonce: Date.now() });
    // Any anchor can sit on a slide: a pin, a box, a moment in a video, or
    // words in a slide's Text on Image (direct instruction).
    const onSlideText = !!anchor && isHighlightAnchor(anchor) && anchor.field === "slide_text";
    if (anchor && (isPinAnchor(anchor) || isRegionAnchor(anchor) || isTimeAnchor(anchor) || onSlideText)) {
      const i = ((anchor as { slide?: number }).slide ?? 1) - 1;
      if (i < frames.length && i !== frameIndex) {
        setSlideIndex(i);
        setVideoMoment(null);
      }
    }
  }

  // From the table's Add Feedback (direct instruction): ?compose=1 opens
  // with the comment box focused, read once, then leaves the address.
  const askedCompose = useSearchParams().get("compose");
  const [compose] = useState(() => !!askedCompose);
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("compose")) return;
    url.searchParams.delete("compose");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  // From the bell (a mention, phase138): ?comment= opens at that comment's
  // thread, once the comments are here, then leaves the address.
  // Asked again from the bell while already here, it does so again.
  const askedComment = useSearchParams().get("comment");
  const [commentAsked, setCommentAsked] = useState<string | null>(null);
  if (askedComment && askedComment !== commentAsked && allComments?.length) {
    setCommentAsked(askedComment);
    const asked = allComments.find((c) => c.id === askedComment);
    if (asked) setHighlightedCommentId(asked.parent_id ?? asked.id);
  } else if (!askedComment && commentAsked) {
    setCommentAsked(null);
  }
  useEffect(() => {
    if (!commentAsked) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has("comment")) return;
    url.searchParams.delete("comment");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, [commentAsked]);

  const { pins, regions, nextAnnotationNumber, captionHighlights, draftMark, draftWords } = (() => {
    // Only the pins and boxes on the slide being shown.
    const onVersion = (allComments ?? []).filter(
      (c) => activeCreativeVersion && c.creative_version_id === activeCreativeVersion.id,
    );
    const forVersion = onVersion.filter(
      (c) => ((c.anchor as { slide?: number } | null)?.slide ?? 1) === slidePosition,
    );
    const pins = forVersion
      .filter((c) => isPinAnchor(c.anchor))
      .map((c) => ({ ...(c.anchor as PinAnchor), commentId: c.id, resolved: !!c.resolved_at }));
    const regions = forVersion
      .filter((c) => isRegionAnchor(c.anchor))
      .map((c) => ({ ...(c.anchor as RegionAnchor), commentId: c.id, resolved: !!c.resolved_at }));
    // Numbered across every slide, so slide 2's first pin follows slide 1's.
    const nextAnnotationNumber =
      onVersion.filter((c) => isPinAnchor(c.anchor) || isRegionAnchor(c.anchor)).length + 1;

    const captionHighlights = (allComments ?? [])
      .filter(
        (c) =>
          activeCopyVersion &&
          c.copy_version_id === activeCopyVersion.id &&
          isHighlightAnchor(c.anchor),
      )
      .map((c) => ({ ...(c.anchor as HighlightAnchor), commentId: c.id }));

    // The pin or area placed, when it's on the slide being shown.
    const draftMark =
      draft && (isPinAnchor(draft.anchor) || isRegionAnchor(draft.anchor)) && (draft.anchor.slide ?? 1) === slidePosition
        ? draft.anchor
        : null;
    // The words picked: the caption's, or the slide being shown's.
    const draftWords =
      draft &&
      isHighlightAnchor(draft.anchor) &&
      (draft.anchor.field !== "slide_text" || ((draft.anchor as { slide?: number }).slide ?? 1) === slidePosition)
        ? draft.anchor
        : null;

    return { pins, regions, nextAnnotationNumber, captionHighlights, draftMark, draftWords };
  })();

  // Text on Image, shown where the artwork goes until there is some (direct
  // instruction), and commented on as a caption is: the slide's own words,
  // its comments' highlights while their words are still where they were
  // (the text is on the post, not in versions, so it can change).
  // An earlier version picked (phase161) shows its words; the latest, the
  // post's own.
  const oldToiPicked = !!activeToi && activeToi.id !== toiVersions[0]?.id;
  const oldVoPicked = !!activeVo && activeVo.id !== voVersions[0]?.id;
  const slideTextRaw = (oldToiPicked ? activeToi.slides : creative?.slide_text)?.[slidePosition - 1] ?? "";
  const slideTextNow = slideTextRaw.trim() ? slideTextRaw : "";
  // Its VO script, under it until there's artwork (direct instruction): the
  // team's only, as everywhere else.
  const voRaw = oldVoPicked ? activeVo.body : (creative?.voiceover ?? "");
  const voNow = isStaff && voRaw.trim() ? voRaw : "";
  // Where those words show (the placeholder, before artwork), their
  // versions are picked, and a comment made there records them (phase161).
  const prodShown = isStaff && creativeVersions !== undefined && !currentSlide && !creative?.artwork_removed_at;
  const showToiPicker = prodShown && toiVersions.length > 0;
  const showVoPicker = prodShown && voVersions.length > 0 && hasVideoFormat(postFormats(creative ?? { format: null, formats: null }));
  const oldToi = showToiPicker && oldToiPicked;
  const oldVo = showVoPicker && oldVoPicked;
  // A thumbnail other than the newest with a picture (the one shown by
  // default). Any of these showing an earlier version: Reset (direct
  // instruction, 10 Dec 2026) puts them all back to the latest.
  const oldThumb = !!thumbnailId && activeThumbnail?.id !== thumbnailVersions?.find((v) => v.asset)?.id;
  // Another caption or headline picked counts too, so Reset is there to
  // put it back, as on a review link (direct instruction, 17 Dec 2026).
  const anyOld = oldCreative || oldCopy || oldToi || oldVo || oldThumb || captionVariant !== "primary" || headlineVariant !== "headline";
  function resetVersions() {
    setCaptionVariant("primary");
    setHeadlineVariant("headline");
    setCreativeVersionId(null);
    setCopyVersionId(null);
    setThumbnailId(null);
    setToiVersionId(null);
    setVoVersionId(null);
    restoreVideos();
  }
  // The toolbar never wraps (direct instruction, 10 Dec 2026): where it
  // would, Versions moves down to the post's top-right corner, above
  // Fullscreen, then Share, + and Edit too. Tried widest first before each
  // paint, so it's never seen on two lines: 0 all in the bar, 1 Versions
  // in the corner, 2 the buttons too. Tried again from 0 whenever the bar's
  // width, Reset or who's here changes.
  const stageHRef = useRef<HTMLDivElement>(null);
  const [crowd, setCrowd] = useState(0);
  const [barW, setBarW] = useState(0);
  const fitKey = `${barW}|${anyOld}|${hereToo.length}|${isStaff}`;
  const [crowdFor, setCrowdFor] = useState(fitKey);
  if (crowdFor !== fitKey) {
    setCrowdFor(fitKey);
    setCrowd(0);
  }
  const hasStageH = !!creative && !creativeLoading && !phone;
  // The post's name, centred over the phone, kept clear of the corners:
  // the back link on the left, the corner's buttons on the right (direct
  // instruction: they'd crossed). Cut short with "…" past that.
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;
    const fit = () => {
      const side = Math.max(
        wrap.querySelector<HTMLElement>(":scope > .vselbar")?.offsetWidth ?? 0,
        wrap.querySelector<HTMLElement>(":scope > .revback")?.offsetWidth ?? 0,
      );
      // How far down the right corner's buttons reach, for the Brief.
      const corner = wrap.querySelector<HTMLElement>(":scope > .vselbar");
      wrap.style.setProperty("--corner-b", `${corner?.offsetHeight ? corner.offsetTop + corner.offsetHeight : 0}px`);
      wrap.style.setProperty("--title-max", `${Math.max(120, wrap.clientWidth - 2 * (side + 16))}px`);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(wrap);
    for (const el of wrap.querySelectorAll(":scope > .vselbar, :scope > .revback")) observer.observe(el);
    return () => observer.disconnect();
  }, [hasStageH]);
  useLayoutEffect(() => {
    const bar = stageHRef.current;
    if (!bar) return;
    const observer = new ResizeObserver(([entry]) => setBarW(Math.round(entry.contentRect.width)));
    observer.observe(bar);
    return () => observer.disconnect();
  }, [hasStageH]);
  useLayoutEffect(() => {
    const bar = stageHRef.current;
    if (!bar) return;
    const tools = bar.querySelector<HTMLElement>(":scope > .tools");
    const first = bar.firstElementChild as HTMLElement | null;
    if (!tools || !first || first === tools) return;
    // On a row of its own (below the Status's), or its own buttons on two.
    const t = tools.getBoundingClientRect();
    const wraps = t.top >= first.getBoundingClientRect().bottom - 2 || t.height > 40;
    if (wraps && crowd < 2) setCrowd(crowd + 1);
  }, [crowd, fitKey]);
  // Comments made on another version of these words aren't marked on these.
  const onShownProd = (c: { voiceover_version_id: string | null; slide_text_version_id: string | null }, field: "voiceover" | "slide_text") => {
    const made = field === "voiceover" ? c.voiceover_version_id : c.slide_text_version_id;
    const shown = field === "voiceover" ? activeVo?.id : activeToi?.id;
    return !made || !shown || made === shown;
  };
  // Its comments' highlights, while their words are still where they were.
  const voHighlights = (allComments ?? [])
    .filter(
      (c) =>
        isHighlightAnchor(c.anchor) &&
        c.anchor.field === "voiceover" &&
        onShownProd(c, "voiceover") &&
        voNow.slice(c.anchor.start, c.anchor.end) === c.anchor.quote,
    )
    .map((c) => ({ ...(c.anchor as HighlightAnchor), commentId: c.id }));
  const slideTextHighlights = (allComments ?? [])
    .filter(
      (c) =>
        isHighlightAnchor(c.anchor) &&
        c.anchor.field === "slide_text" &&
        onShownProd(c, "slide_text") &&
        ((c.anchor as { slide?: number }).slide ?? 1) === slidePosition &&
        slideTextNow.slice(c.anchor.start, c.anchor.end) === c.anchor.quote,
    )
    .map((c) => ({ ...(c.anchor as HighlightAnchor), commentId: c.id }));

  if (creativeLoading) {
    return (
      <div className="pad">
        <p className="sub">Frank is working…</p>
      </div>
    );
  }

  if (creativeError || !creative) {
    return (
      <div className="pad">
        <div className="empty">
          <b>Couldn&rsquo;t load this creative</b>
          <span>It may have been archived, or you may not have access.</span>
        </div>
      </div>
    );
  }

  const clientName = creative.projects?.clients?.name ?? "This client";
  const back = fromConcepts
    ? { href: `/projects/${creative.project_id}/concepts?stage=table`, label: "Concept Generator" }
    : { href: `/projects/${creative.project_id}?post=${creative.id}`, label: creative.projects?.name ?? "Project" };
  const isVideoPost = hasVideoFormat(postFormats(creative));
  // The client's name and logo; an Instagram post shows its connected
  // handle and picture instead (PlatformPost).
  const accountName = clientName;
  const caption = activeCopyVersion?.fields?.caption;
  // An ad's caption and headline showing (picked in Versions), their words
  // commented on as that one (direct instruction, 17 Dec 2026).
  const shownKeys = shownVariantKeys(activeCopyVersion?.fields, captionVariant, headlineVariant, variantCountsOf(creative));
  // Formats with no copy of their own (Print, a website banner): just the asset.
  const noCopyFormat = postFormats(creative).length > 0 && copyFieldsFor(postFormats(creative)).length === 0;
  // A Review type's page or email (a website, say) comes with its words in
  // it (decided directly, 21 Dec 2026): no "No copy yet" or Write Copy
  // under it, nor stand-in lines; copy written anyway still shows.
  const reviewType =
    creative.projects?.delivery === "continuous" &&
    typeWorkflow(projectTypes?.find((t) => t.delivery === "continuous" && t.name === creative.projects?.type)?.columns) === "review";
  const isVideo = currentSlide?.asset.mime_type.startsWith("video/");
  // Every comment on this version made at a moment, as timeline markers.
  const videoMarkers: TimelineMarker[] = (allComments ?? [])
    .filter(
      (c) =>
        !c.parent_id &&
        activeCreativeVersion &&
        c.creative_version_id === activeCreativeVersion.id &&
        // A carousel's video slide has its own timeline.
        ((c.anchor as { slide?: number } | null)?.slide ?? 1) === slidePosition,
    )
    .flatMap((c) => {
      const t = commentTime(c.anchor);
      if (t === null) return [];
      const kind = isPinAnchor(c.anchor) ? "pin" : isRegionAnchor(c.anchor) ? "region" : "time";
      return [{ commentId: c.id, t, kind, author: c.author?.name || c.guest_name || "Someone", body: c.body } as TimelineMarker];
    });

  // The artwork, its slides or its video: the same on a computer and on a
  // phone.
  // The format the post is shown as (FormatSwitch): its main one unless
  // another is picked.
  const shownFormat = viewFormat && postFormats(creative).includes(viewFormat) ? viewFormat : creative.format;
  // A Project's piece with no format yet is drawn as Other Creative, in an
  // iPad, not an Instagram post in a phone (19 Dec 2026).
  const drawnFormat = shownFormat ?? (creative.projects?.delivery === "continuous" ? "general" : null);
  // What a piece is called: a post in a planner, an asset in a Project.
  const word = itemWord(creative.projects?.delivery);
  // Other Content's formats sit in an iPad (decided directly).
  const device = postTemplate(drawnFormat).device;
  // An iPad or a desktop window (a web page or an email): wide, laid out as
  // an iPad.
  const tablet = device !== "phone";
  // Which way the iPad's held: an email upright, a board as its artwork
  // is (tabletOrientation), the iPad a fixed size (decided directly).
  const orientation = (artRatio: number | null) => tabletOrientation(drawnFormat, postSize(drawnFormat, creative.sizes), artRatio);

  const media = (
    <>
      {/* Until the versions are known, the post's own shape holds
          the space (direct instruction: no jumping height). */}
      {creativeVersions === undefined ? (
        // A tall format (a Reel, a Story) is nearly always a
        // video: held as an empty player, timeline and all.
        formatRatio(shownFormat, creative.sizes) < 0.8 ? (
          <VideoPlayer src={undefined} ratio={formatRatio(shownFormat, creative.sizes)} markers={[]} highlightedCommentId={null} onMarker={() => {}} seek={null} />
        ) : (
          <div className="ig-hold" style={{ aspectRatio: aspectRatioCss(shownFormat, creative.sizes) }} />
        )
      ) : /* No version yet, one saved with every slide removed, or a
          carousel slide with nothing on it yet. */
      !currentSlide ? (
        <NoArtwork
          format={drawnFormat}
          sizes={creative.sizes}
          // Its Text on Image from the top, selectable for a comment as a
          // caption is (direct instruction).
          top={
            (slideTextNow || voNow) && !creative.artwork_removed_at ? (
              <>
                {slideTextNow && (
                  <div className="noart-toi">
                    {/* Always named, as the VO is (direct instruction). */}
                    <span className="noart-lbl">Text on Image</span>
                    <CaptionHighlighter
                      text={slideTextNow}
                      field="slide_text"
                      highlights={slideTextHighlights}
                      highlightedCommentId={highlightedCommentId}
                      draft={draftWords}
                      onSelect={setHighlightedCommentId}
                      onPlace={(anchor) => place({ anchor: { ...anchor, ...(frames.length > 1 ? { slide: slidePosition } : {}) } })}
                    />
                  </div>
                )}
                {/* The VO script too, for the team (direct instruction):
                    a client never sees it. */}
                {voNow && (
                  <div className="noart-toi noart-vo">
                    <span className="noart-lbl">VO</span>
                    {/* Its words take comments too, always Private
                        (direct instruction, phase152): a quote of it
                        mustn't reach the client. */}
                    <CaptionHighlighter
                      text={voNow}
                      field="voiceover"
                      highlights={voHighlights}
                      highlightedCommentId={highlightedCommentId}
                      draft={draftWords}
                      onSelect={setHighlightedCommentId}
                      onPlace={(anchor) => place({ anchor })}
                    />
                  </div>
                )}
              </>
            ) : undefined
          }
          title={creative.artwork_removed_at ? "Artwork removed" : undefined}
          note={
            membershipLoading
              ? undefined
              : creative.artwork_removed_at
                ? creative.scheduled_at
                  ? `Removed on ${dayMonth(creative.artwork_removed_at)}, ${keepDays} days after the ${word.lower} went live. Its copy and comments are kept.`
                  : `Removed on ${dayMonth(creative.artwork_removed_at)}. Its copy and comments are kept.`
                : frames.length > 1
                ? `Slide ${slidePosition} has no artwork yet.`
                : isStaff
                  ? activeCopyVersion
                    ? "The copy is in. Add the artwork once it has been made."
                    : "Add the artwork once it has been made."
                  : `The agency hasn't uploaded the artwork for this ${word.lower} yet.`
          }
        >
          {isStaff && !phone && !creative.artwork_removed_at && (
            <button
              type="button"
              className="tpending-btn noart-up"
              onClick={() => setCreativeModalTab("upload")}
            >
              Upload {artworkNoun(postFormats(creative), creative.slide_count)}
              {/* It opens the post window: the table's diagonal arrow
                  (direct instruction). */}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 17L17 7M9 7h8v8" />
              </svg>
            </button>
          )}
        </NoArtwork>
      ) : !signedUrl && signing && !isVideo ? (
        <div className="ig-hold" style={{ aspectRatio: aspectRatioCss(shownFormat, creative.sizes) }} />
      ) : !signedUrl && !isVideo ? (
        <div className="ig-noasset">
          {currentSlide?.asset.filename ?? "No preview available"}
        </div>
      ) : isVideo ? (
        <VideoPlayer
          // Each video slide is its own player, from 0:00.
          key={slidePosition}
          src={signedUrl ?? undefined}
          // The post's thumbnail as its cover, on its first frame.
          cover={slidePosition === 1 ? (thumbnailUrl ?? null) : null}
          ratio={formatRatio(shownFormat, creative.sizes)}
          expandable={opensFullInPhone(shownFormat)}
          // Filling the drawn phone's screen from the start (direct
          // instruction, 10 Dec 2026); not on a phone, whose screen it is.
          startFull={!phone}
          // Fullscreen's Use as Thumbnail reads the paused frame (direct
          // instruction: there only, not on the video's own bar).
          onFrameApi={expanded && thumbFromFrame ? setFrameApi : undefined}
          markers={videoMarkers}
          highlightedCommentId={highlightedCommentId}
          // As a pin picked: the comments come back if folded away (direct
          // instruction, 10 Dec 2026).
          onMarker={highlightComment}
          seek={videoSeek}
          pauseNow={toolMode !== null}
          onMoment={setVideoMoment}
          // Paused, a comment's pin or box shows on the frame it
          // was made on; while playing, none do.
          overlay={(t, paused) => (
            <AnnotationLayer
              mode={paused ? toolMode : null}
              pins={paused ? pins.filter((p) => Math.abs((p.t ?? 0) - t) < VIDEO_FRAME_TOLERANCE) : []}
              regions={paused ? regions.filter((r) => Math.abs((r.t ?? 0) - t) < VIDEO_FRAME_TOLERANCE) : []}
              nextNumber={nextAnnotationNumber}
              highlightedCommentId={highlightedCommentId}
              draft={paused && draftMark && Math.abs((draftMark.t ?? 0) - t) < VIDEO_FRAME_TOLERANCE ? draftMark : null}
              onSelect={setHighlightedCommentId}
              onPlace={(anchor) =>
                place({
                  creativeVersionId: activeCreativeVersion!.id,
                  anchor: {
                    ...anchor,
                    t: Math.round(t * 100) / 100,
                    ...(frames.length > 1 ? { slide: slidePosition } : {}),
                  },
                })
              }
            />
          )}
        />
      ) : (
        // The image and its pins share one box the image's own
        // size, so a pin stays put when the image is centred
        // (a Story, on black).
        <div className="ig-frame">
          {/* Signed URLs are short-lived and per-request — not a
              fit for next/image's static optimisation. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={slidePosition}
            className={slideDir ? `car-in-${slideDir}` : undefined}
            src={signedUrl ?? undefined}
            alt={creative.name}
            // The format's shape until the image's own is known.
            style={{ aspectRatio: `auto ${aspectRatioCss(shownFormat, creative.sizes)}` }}
          />
          {/* Comment, over the top right, on a phone (QuickComment). */}
          <QuickCommentButton className="over-image" />
          <AnnotationLayer
            mode={toolMode}
            pins={pins}
            regions={regions}
            nextNumber={nextAnnotationNumber}
            highlightedCommentId={highlightedCommentId}
            draft={draftMark}
            onSelect={setHighlightedCommentId}
            onPlace={(anchor) =>
              place({
                // A slide is showing, so its version exists.
                creativeVersionId: activeCreativeVersion!.id,
                anchor: frames.length > 1 ? { ...anchor, slide: slidePosition } : anchor,
              })
            }
          />
        </div>
      )}
      <CarouselNav
        index={frameIndex}
        count={frames.length}
        onChange={goToSlide}
        overVideo={!!isVideo}
        story={isStoryFormat(shownFormat)}
      />
      {/* Its original removed after the post went live, a low-res copy
          kept (phase219, decided directly 13 Dec 2026). */}
      {currentSlide?.asset.original_removed_at && (
        <LowResNote
          text={`Original removed on ${dayMonth(currentSlide.asset.original_removed_at)}${creative.scheduled_at ? `, ${keepDays} days after going live` : ""}. This is a low-res copy.`}
        />
      )}
    </>
  );

  // The comments, on a computer beside the post and on a phone under it.
  const comments = showComments ? (
    <CommentsPanel
      creativeId={id}
      highlightedCommentId={highlightedCommentId}
      onHighlight={highlightComment}
      hideable={canHideComments}
      onHide={expanded ? () => setFsShown(false) : undefined}
      toolMode={toolMode}
      onToolModeChange={setToolMode}
      // Not in Fullscreen, where the artwork's pins aren't drawn.
      // Everywhere there's artwork to place them on, Fullscreen and a phone
      // included (direct instruction, 7 Dec 2026).
      canAnnotate={!!currentSlide}
      videoMoment={isVideo ? videoMoment : null}
      videoSlide={isVideo && frames.length > 1 ? slidePosition : null}
      creativeVersionId={activeCreativeVersion?.id ?? null}
      copyVersionId={activeCopyVersion?.id ?? null}
      slideTextVersionId={showToiPicker ? (activeToi?.id ?? null) : null}
      voiceoverVersionId={showVoPicker ? (activeVo?.id ?? null) : null}
      draft={draft}
      onClearDraft={() => setPlaced(null)}
      compose={compose}
    />
  ) : null;

  // On a phone, the post in one column (direct instruction): for copying
  // and opening its Final Asset, and its comments. The team's status within
  // the stage shows as the pill does here (3b. Internal QC).
  if (phone) {
    const status = pillOptions.find((o) => o.id === creative.status_id);
    return (
      // The comment bubble over the artwork (QuickComment).
      <QuickCommentContext.Provider value={true}>
      <QuickCommentBar />
      <MobilePost
        backHref={back.href}
        backLabel={back.label}
        stageText={creative.exception ? exceptionLabel(creative.exception) : (status?.text ?? `${creative.stage}. ${stageLabel(creative.stage, "scheduled")}`)}
        stageColor={stageColor(creative.stage, creative.exception ?? null)}
        date={publishDate(creative.projects?.delivery, creative.scheduled_at, creative.due_on)}
        late={creative.projects?.delivery === "continuous" ? isPastDue(creative) : isOverdue(creative)}
        name={creative.name}
        formats={postFormats(creative)}
        shownFormat={shownFormat}
        onShowFormat={setViewFormat}
        fields={activeCopyVersion?.fields}
        accountName={accountName}
        avatarUrl={clientLogoUrl ?? null}
        instagram={igProfile}
        media={media}
        caption={caption || null}
        copy={
          noCopyFormat ? null : copySummaryParts(activeCopyVersion?.fields ?? {}, postFormats(creative)).others.length ? (
            <CopyFieldsPreview fields={activeCopyVersion?.fields} formatIds={postFormats(creative)} />
          ) : reviewType ? null : (
            <span className="ig-nocopy">
              {isStaff ? "No copy yet." : "The agency hasn't written the copy for this post yet."}
            </span>
          )
        }
        assetLink={isStaff ? (assetLink ?? null) : null}
        comments={comments}
        commentJump={showComments ? <CommentCountJump count={(allComments ?? []).length} scope="app" /> : null}
      />
      </QuickCommentContext.Provider>
    );
  }

  // Versions, and Share, + and Edit: in the toolbar, or, where it would
  // wrap, in the post's corner (crowd, above).
  // The versions in one menu, beside Share (direct instruction, 10 Dec
  // 2026), Reset beside it while any is an earlier one. The team's: a
  // client sees only the latest.
  const versionsMenu = (
      <VersionsMenu old={anyOld} flashAt={flash?.at ?? null} onReset={resetVersions}>
      {isStaff && (
      <>
      <div className={`vsel${flash?.which.includes("creative") ? " vflash" : ""}`} key={`c${flash?.at ?? 0}`}>
        <label htmlFor="vCreative">Creative</label>
        <select
          id="vCreative"
          value={activeCreativeVersion?.id ?? ""}
          onChange={(e) => setCreativeVersionId(e.target.value)}
          disabled={!creativeVersions?.length}
          className={oldCreative ? "vold" : undefined}
        >
          {creativeVersions?.length ? (
            creativeVersions.map((v, i) => (
              <option key={v.id} value={v.id} className={i > 0 ? "vold" : "vnow"}>
                V{v.version_no}
              </option>
            ))
          ) : (
            <option value="">—</option>
          )}
        </select>
      </div>
      {/* A video's thumbnail versions (phase118, direct instruction),
          between Creative and Copy; the chosen one is the video's
          cover in the phone. */}
      {isVideoPost && !!thumbnailVersions?.length && (
        <div className="vsel">
          <label htmlFor="vThumb">Thumbnail</label>
          <select id="vThumb" value={activeThumbnail?.id ?? ""} onChange={(e) => setThumbnailId(e.target.value)}>
            {thumbnailVersions.map((v) => (
              <option key={v.id} value={v.id}>
                V{v.versionNo}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className={`vsel${flash?.which.includes("copy") ? " vflash" : ""}`} key={`p${flash?.at ?? 0}`}>
        <label htmlFor="vCopy">Copy</label>
        <select
          id="vCopy"
          value={activeCopyVersion?.id ?? ""}
          onChange={(e) => setCopyVersionId(e.target.value)}
          disabled={!copyVersions?.length}
          className={oldCopy ? "vold" : undefined}
        >
          {copyVersions?.length ? (
            copyVersions.map((v, i) => (
              <option key={v.id} value={v.id} className={i > 0 ? "vold" : "vnow"}>
                V{v.version_no}
              </option>
            ))
          ) : (
            <option value="">—</option>
          )}
        </select>
      </div>
      </>
      )}
      {/* Text on Image's and the VO's versions (phase161, direct
          instruction): the team's, while the placeholder shows
          their words; the VO's on a video post only. */}
      {showToiPicker && (
        <div className={`vsel${flash?.which.includes("toi") ? " vflash" : ""}`} key={`t${flash?.at ?? 0}`}>
          <label htmlFor="vToi">Text on Image</label>
          <select id="vToi" value={activeToi?.id ?? ""} onChange={(e) => setToiVersionId(e.target.value)} className={oldToi ? "vold" : undefined}>
            {toiVersions.map((v, i) => (
              <option key={v.id} value={v.id} className={i > 0 ? "vold" : "vnow"}>
                V{v.versionNo}
              </option>
            ))}
          </select>
        </div>
      )}
      {showVoPicker && (
        <div className={`vsel${flash?.which.includes("vo") ? " vflash" : ""}`} key={`v${flash?.at ?? 0}`}>
          <label htmlFor="vVo">VO</label>
          <select id="vVo" value={activeVo?.id ?? ""} onChange={(e) => setVoVersionId(e.target.value)} className={oldVo ? "vold" : undefined}>
            {voVersions.map((v, i) => (
              <option key={v.id} value={v.id} className={i > 0 ? "vold" : "vnow"}>
                V{v.versionNo}
              </option>
            ))}
          </select>
        </div>
      )}
        {/* A Meta ad's caption and headline shown (direct instruction, 11
            Dec 2026: in Versions, not under the phone). */}
        <VariantSelects
          fields={activeCopyVersion?.fields}
          formats={[shownFormat].filter(Boolean) as string[]}
          counts={variantCountsOf(creative)}
          caption={captionVariant}
          headline={headlineVariant}
          onCaption={setCaptionVariant}
          onHeadline={setHeadlineVariant}
        />
      </VersionsMenu>
  );
  const postActions = (
    <div className="tacts">
        {/* Share for review, a button beside + Post (direct
            instruction), at any status (phase150): the account
            manager decides whether to send it. */}
        <button
          type="button"
          className="btn primary"
          aria-label="Share for review"
          onClick={() => setShareOpen(true)}
        >
          Share
        </button>
        {creative.projects && (
          <button
            type="button"
            className="btn primary newpost"
            title={`New ${itemWord(creative.projects.delivery).one}`}
            aria-label={`New ${itemWord(creative.projects.delivery).one}`}
            // To the project's table, the New Post window open there
            // (direct instruction).
            onClick={() => router.push(`/projects/${creative.projects!.id}?new=1`)}
          >
            +<span className="newpost-l"> New</span>
          </button>
        )}
        <button
          type="button"
          className="btn primary"
          data-tour="edit"
          onClick={() => setCreativeModalTab("upload")}
        >
          Edit
        </button>
    </div>
  );

  return (
    <div className={`review${showComments ? "" : " nocomments"}${cmtsHidden ? " cmtshidden" : ""}${expanded && showComments && !cmtsHidden ? " fscmts" : ""}${expanded && cmtsHidden ? " fsrail" : ""}`}>

      {/* Laid out, but not shown, until what decides its size is known —
          who's looking (the staff controls can add a header row, which
          re-scales the phone) and the post's versions — so it appears once,
          at its real size (direct instruction: no jumping height). */}
      <div className={`stage${membershipLoading || creativeVersions === undefined ? " stage-wait" : ""}`}>
        <div className="stage-h" ref={stageHRef}>
          {/* One Status dropdown, as on the table (direct instruction, in
              place of the six stage pills): every stage, each followed by
              its statuses. A client sees the post's stage, not changeable. */}
          {membership && (
            <div className="stagesel">
              {isStaff ? (
                <StagePillMenu
                  post={creative}
                  statuses={projectStatuses}
                  delivery={creative.projects?.delivery === "continuous" ? "continuous" : "scheduled"}
                  color={stageColor(creative.stage, creative.exception ?? null)}
                />
              ) : (
                <span className="stg" style={{ background: stageColor(creative.stage, creative.exception ?? null) }}>
                  {creative.exception ? (
                    exceptionLabel(creative.exception)
                  ) : (
                    <>
                      <span className="no">{creative.stage}.</span>
                      {stageLabel(creative.stage, creative.projects?.delivery === "continuous" ? "continuous" : "scheduled")}
                    </>
                  )}
                </span>
              )}
              {/* The sections as icons after the Status, a separator
                  between, each named on hover (direct instruction). */}
              <span className="toolsep" />
              <SectionRail active={activeSection} onSelect={setActiveSection} sections={feedShown ? SECTIONS : SECTIONS.filter((s) => s.id !== "feed")} />
            </div>
          )}
          <div className="tools">
            {/* Who's here, in pictures only (direct instruction: no
                "is editing" line); someone editing has a pulsing dot, and
                says so on hover. */}
            <PresenceAvatars people={hereToo} describe={(p) => (p.editing ? `${firstName(p.name)} is editing` : p.name)} />
            {isStaff && (
              <>
                <span className="toolsep" />
                {crowd < 1 && versionsMenu}
                {crowd < 2 && postActions}
              </>
            )}
          </div>
        </div>
        {/* The sections as icons in the centre panel's top-left corner
            (direct instruction: in place of the left column). */}
        <div className="canvas-wrap" ref={canvasWrapRef}>
        {/* Back to the project's table, on this post's row (direct
            instruction), above the sections; or to the Concept Generator's
            In the Table, when opened from there. */}
        {creative.projects && (
          <Link className="revback" href={back.href} title={`Back to ${back.label}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 18l-6-6 6-6" />
            </svg>
            <span>{back.label}</span>
          </Link>
        )}
        {/* The Creative and Copy versions in the centre panel's top-right
            corner, opposite the sections (direct instruction: to give the
            pills and buttons room). A client sees only the latest, so no
            pickers (direct instruction, 26 Nov 2026). */}
        <div className="vselbar">
              {/* Where the toolbar would wrap: Share, + and Edit, then
                  Versions, above Fullscreen (direct instruction). */}
              {isStaff && crowd >= 2 && postActions}
              {isStaff && crowd >= 1 && versionsMenu}
              {/* The phone full size (direct instruction): at the top,
                  "Fullscreen" then its button, square. */}
              {activeSection === "content" && (
                <div className="vsel">
                  <label htmlFor="vExpand">Fullscreen</label>
                  <button
                    id="vExpand"
                    type="button"
                    className="vexpand-btn"
                    aria-label="See it full size"
                    title="See it full size"
                    onClick={() => setExpanded(true)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />
                    </svg>
                  </button>
                </div>
              )}
              {/* The final asset's link, once added (phase126, direct
                  instruction): under the pickers, the button alone, the
                  team's only. */}
              {isStaff && assetLink && (
                <div className="vsel">
                  <OpenAsset url={assetLink} />
                </div>
              )}
              {/* With no link, the latest thumbnail in Frank to download
                  (decided directly, 7 Dec 2026). */}
              {/* Not once its original's gone (phase219): only a low-res
                  copy is left. */}
              {isStaff && (thumbLink || (latestThumb && !latestThumb.original_removed_at)) && (
                <div className="vsel">
                  <FinalThumbnail url={thumbLink} asset={latestThumb} />
                </div>
              )}
        </div>
        <div className="canvas">
          <div>
            {activeSection === "brief" && (
              <BriefPanel
                creative={creative}
                teamNames={teamNames}
                // Not where the Concept is optional (a Review type), nor on
                // a phone, as Upload isn't.
                onAddConcept={
                  isStaff && !phone && !reviewType
                    ? () => {
                        setAtConcept(true);
                        setCreativeModalTab("brief");
                      }
                    : undefined
                }
              />
            )}
            {/* Always the post, even before anything's made (direct
                instruction): the artwork's place and the copy's each say
                what's missing, so it reads like the post it will be. In
                the same phone as the Feed Preview, laid out like a live
                post opened there (direct instruction); the title and
                format are in the header already. */}
            {activeSection === "content" && (
              <PostNeighbours
                creativeId={creative.id}
                projectId={creative.project_id}
                delivery={creative.projects?.delivery}
                name={creative.name}
                scheduledAt={creative.scheduled_at}
                dueOn={creative.due_on}
                publishOn={creative.publish_on}
                formats={postFormats(creative)}
                shownFormat={shownFormat}
                onShowFormat={setViewFormat}
                wide={tablet}
                oldVersion={oldCreative || oldCopy || oldToi || oldVo}
              >
              {/* 15% smaller, with the post's date and title above it
                  (direct instruction), to make room beside it. */}
              {/* Room under it for the scroll note (direct instruction). */}
              {/* The phone full size over the page (direct instruction: a
                  video small on a laptop), the same phone lifted out, so a
                  playing video or a carousel's slide carries on. */}
              <div
                className={`pexpand${expanded ? " on" : ""}`}
                role={expanded ? "dialog" : undefined}
                aria-modal={expanded ? true : undefined}
                aria-label={expanded ? "The post full size" : undefined}
                onClick={(e) => {
                  if (expanded && e.target === e.currentTarget) setExpanded(false);
                }}
              >
              {/* Fullscreen's tools, top right (direct instruction): Safe
                  Zones, Use as Thumbnail, Hide Comments, then close. The first two the
                  team's only, on the formats they're for. */}
              {expanded && (
                <div className="pexpand-tools">
                  {isStaff && safeZoneKind(shownFormat) && (
                    <button
                      type="button"
                      className="pexpand-zones"
                      aria-pressed={safeZonesOn}
                      title="Where the app's own buttons and words sit over the post"
                      onClick={() => setSafeZonesOn((on) => !on)}
                    >
                      Safe Zones {safeZonesOn ? "On" : "Off"}
                    </button>
                  )}
                  {isStaff && shownFormat === "ig_reel" && (
                    <button
                      type="button"
                      className="pexpand-zones"
                      aria-pressed={feedCropOn}
                      title="What a follower sees of the Reel in the feed: its middle 1080×1440"
                      onClick={() => setFeedCropOn((on) => !on)}
                    >
                      Feed Crop {feedCropOn ? "On" : "Off"}
                    </button>
                  )}
                  {/* A paused frame as the next thumbnail: usable once the
                      video's paused, said so while it plays. */}
                  {thumbFromFrame && (
                    <button
                      type="button"
                      className="pexpand-zones pexpand-thumb"
                      disabled={!frameApi?.paused}
                      title={frameApi?.paused ? "Use this frame as the thumbnail (← → step a frame)" : "Pause on a frame first"}
                      onClick={() => void pickFrame()}
                    >
                      <svg viewBox="0 0 24 24" aria-hidden="true">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <path d="M21 15l-5-5L5 21" />
                      </svg>
                      Use as Thumbnail
                    </button>
                  )}
                  <button
                    type="button"
                    className="pexpand-btn"
                    aria-label="Close the full-size view"
                    title="Close (Esc)"
                    onClick={() => setExpanded(false)}
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" />
                    </svg>
                  </button>
                </div>
              )}
              {frameToUse && (
                <FrameDialog
                  frame={frameToUse}
                  title="Use as Thumbnail"
                  confirmLabel={`Save as Thumbnail V${latestThumbnailNo + 1}`}
                  onConfirm={async (file) => {
                    await saveThumbnail.mutateAsync({ file, latestVersionNo: latestThumbnailNo });
                    // The new one, as the cover.
                    setThumbnailId(null);
                  }}
                  onClose={() => setFrameToUse(null)}
                />
              )}
              {frameError && expanded && <p className="autherr pexpand-err">{frameError}</p>}
              {/* Scrolling the phone, said by a label that follows the
                  pointer over it (direct instruction), not a line under it. */}
              <ScrollHint formats={postFormats(creative)}>
              <PhoneFrame device={device} orientation={orientation} reserveX={device === "desktop" ? 120 : tablet ? 320 : 0} scale={0.85} reserve={PNAV_CURRENT_H + (postFormats(creative).length > 3 ? 10 : 0)} fill={expanded}>
              {/* The phone's "Posts" bar, back to the feed; not on an iPad
                  (reported directly: it's Instagram's, not the iPad's). */}
              {!tablet && (
                <div className="lpv-bar">
                  <button
                    type="button"
                    className="lpv-back"
                    aria-label="Back to the feed"
                    onClick={() => setActiveSection("feed")}
                  >
                    <svg viewBox="0 0 24 24">
                      <path d="M15 18l-6-6 6-6" />
                    </svg>
                  </button>
                  <b>Posts</b>
                </div>
              )}
              <div className="pf-scroll">
              {/* As the shown format's platform draws it (decided
                  directly); a Story as Instagram shows one. */}
              <PlatformPost
                format={drawnFormat}
                frame="phone"
                bare={reviewType}
                safeZones={isStaff && expanded && safeZonesOn}
                feedCrop={isStaff && expanded && feedCropOn}
                accountName={accountName}
                // The client's logo (direct instruction), else the ring; an
                // Instagram post, the connected account's own picture.
                avatarUrl={clientLogoUrl ?? null}
                instagram={igProfile}
                media={media}
                // A Meta ad's variants, picked in Versions (VariantSelects).
                fields={variantFields(activeCopyVersion?.fields, captionVariant, headlineVariant, variantCountsOf(creative))}
                captionNode={(() => {
                  // The caption, or a Meta ad's caption showing.
                  const t = postTemplate(shownFormat);
                  const field =
                    t.textField === "caption" ? "caption" : t.textField === "primary" && hasCopyVariants([shownFormat ?? ""]) ? shownKeys.caption : null;
                  const words = field ? activeCopyVersion?.fields?.[field]?.trim() : null;
                  return field && words ? (
                    <CaptionHighlighter
                      text={words}
                      field={field}
                      highlights={captionHighlights.filter((h) => h.field === field)}
                      highlightedCommentId={highlightedCommentId}
                      draft={draftWords}
                      onSelect={setHighlightedCommentId}
                      onPlace={(anchor) => place({ copyVersionId: activeCopyVersion?.id ?? null, anchor })}
                    />
                  ) : undefined;
                })()}
                headlineNode={(() => {
                  // A Meta ad's headline showing, in its bar.
                  if (!hasCopyVariants([shownFormat ?? ""])) return undefined;
                  const words = activeCopyVersion?.fields?.[shownKeys.headline]?.trim();
                  return words ? (
                    <CaptionHighlighter
                      text={words}
                      field={shownKeys.headline}
                      highlights={captionHighlights.filter((h) => h.field === shownKeys.headline)}
                      highlightedCommentId={highlightedCommentId}
                      draft={draftWords}
                      onSelect={setHighlightedCommentId}
                      onPlace={(anchor) => place({ copyVersionId: activeCopyVersion?.id ?? null, anchor })}
                    />
                  ) : undefined;
                })()}
                fallback={
                  // A format with no copy of its own (Print, say) says nothing
                  // about copy (direct instruction).
                  noCopyFormat ? undefined : copySummaryParts(activeCopyVersion?.fields ?? {}, postFormats(creative)).others.length ? (
                    <CopyFieldsPreview fields={activeCopyVersion?.fields} formatIds={postFormats(creative)} />
                  ) : reviewType ? undefined : (
                    <span className="ig-nocopy">
                      {copyVersions?.length
                        ? tablet
                          ? "No copy on this version."
                          : "No caption on this copy version."
                        : isStaff
                          ? "No copy yet."
                          : `The agency hasn't written the copy for this ${word.lower} yet.`}
                      {isStaff && !copyVersions?.length && (
                        <button type="button" className="tpending-btn frame-btn" onClick={() => setCreativeModalTab("upload")}>
                          Write Copy
                          <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path d="M7 17L17 7M9 7h8v8" />
                          </svg>
                        </button>
                      )}
                    </span>
                  )
                }
                footer={
                  // One date format on the server and in the browser (it
                  // was each one's own locale, a hydration mismatch); the
                  // day itself can still differ across midnight between
                  // the server's time zone and the person's.
                  <div className="ig-time" suppressHydrationWarning>
                    {/* Not "Copy saved" (direct instruction, 13 Dec 2026). */}
                    {slides.length > 0 && activeCreativeVersion
                      ? `Uploaded ${new Date(activeCreativeVersion.created_at).toLocaleDateString("en-GB")}`
                      : null}
                  </div>
                }
              />
              </div>
              </PhoneFrame>
              </ScrollHint>
              </div>
              </PostNeighbours>
            )}
            {activeSection === "checks" && isStaff && (
              <ChecksPanel
                creative={creative}
                latestCopyVersion={copyVersions?.[0] ?? null}
                isStaff={isStaff}
              />
            )}
            {activeSection === "feed" && (
              <FeedPreviewGrid
                projectId={creative.project_id}
                clientId={creative.projects?.client_id ?? null}
                activeCreativeId={creative.id}
                brandName={clientName}
                onSelect={selectFeedCreative}
              />
            )}
          </div>
        </div>
        </div>
      </div>
      {showComments && <div className="review-sep" aria-hidden="true" />}

      {comments}
      {cmtsHidden && <CommentsRail open={openComments} comments={allComments ?? []} onShow={expanded ? () => setFsShown(true) : undefined} />}

      {shareOpen && (
        <ShareModal
          projectId={creative.project_id}
          currentCreativeId={creative.id}
          currentName={creative.name}
          brandName={clientName}
          onClose={() => setShareOpen(false)}
        />
      )}

      {creativeModalTab && (
        <CreativeModal
          mode="edit"
          creative={creative}
          creativeVersions={creativeVersions ?? []}
          copyVersions={copyVersions ?? []}
          initialTab={creativeModalTab}
          initialFocus={atConcept ? "concept" : undefined}
          openCheck={openCheck ?? undefined}
          othersEditing={editingNow}
          onClose={() => {
            setCreativeModalTab(null);
            setAtConcept(false);
            setOpenCheck(null);
          }}
          onCreativeVersionCreated={setCreativeVersionId}
          onCopyVersionCreated={setCopyVersionId}
        />
      )}
    </div>
  );
}
