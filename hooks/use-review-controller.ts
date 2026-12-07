"use client";

import { useMemo, useState } from "react";
import {
  useSharedInstagramFeed,
  useSharedReview,
  type SharedCreative,
  type SharedReviewContact,
  type SharedFeedEntry,
} from "./use-shared-review";
import {
  useSubmitSharedComment,
  useSubmitSharedApproval,
  useSubmitSharedRequestChanges,
  useEditSharedComment,
} from "./use-shared-actions";
import { useGuestIdentityStore } from "@/store/guest-identity-store";
import { postFormats } from "@/lib/formats";
import type { PinAnchor, RegionAnchor } from "@/lib/annotations";
import type { ToolMode } from "@/components/creative-review/AnnotationLayer";
import { DEFAULT_APPROVED_DAYS, reviewGroup, reviewSections } from "@/components/review/review-group";

// One data assembly, one set of handlers — the mobile and desktop layouts
// are both driven from this, so there's no separate mobile-only or
// desktop-only path that can drift out of sync with the other.
export function useReviewController(token: string) {
  const [passcode, setPasscode] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [commentDraft, setCommentDraft] = useState("");
  // A video (phase34): the paused moment, whether the next comment is
  // attached to it, the comment picked, and a request to jump to a moment.
  const [videoMoment, setVideoMoment] = useState<number | null>(null);
  // The carousel slide that video is, if it's one of several.
  const [videoSlide, setVideoSlide] = useState<number | null>(null);
  const [attachMoment, setAttachMoment] = useState(true);
  const [highlightedCommentId, setHighlightedCommentId] = useState<string | null>(null);
  // Pin or Area picked, and the pin or area placed on the artwork, waiting
  // in the comment box for its words (phase184), for the client's people
  // and the team alike.
  const [toolMode, setToolMode] = useState<ToolMode>(null);
  const [mark, setMarkState] = useState<(PinAnchor | RegionAnchor) | null>(null);
  const setMark = (m: (PinAnchor | RegionAnchor) | null) => {
    setMarkState(m);
    setToolMode(null);
  };
  const [videoSeek, setVideoSeek] = useState<{ t: number; nonce: number; slide?: number } | null>(null);
  // Another of the post's formats picked to show it as (FormatSwitch).
  const [viewFormat, setViewFormat] = useState<string | null>(null);

  const { data, isLoading, isError } = useSharedReview(token, passcode);
  // The client's real Instagram, if connected (phase54): a Feed view beside
  // the post, showing the shared posts among the real ones.
  const instagram = useSharedInstagramFeed(token, passcode, data?.status === "ok");
  const firstPage = instagram.data?.pages[0];
  // Every page loaded so far, as one feed (scrolling loads the next).
  const liveFeed =
    firstPage?.status === "ok"
      ? {
          ...firstPage.feed,
          posts: instagram.data!.pages.flatMap((p) => (p.status === "ok" ? p.feed.posts : [])),
        }
      : null;
  const liveMore = {
    hasMore: !!instagram.hasNextPage,
    loading: instagram.isFetchingNextPage,
    onMore: () => void instagram.fetchNextPage(),
  };
  const [view, setView] = useState<"brief" | "post" | "feed">("post");
  // Who's commenting, remembered for this client only (the workspace and
  // client's names; the page has no ids to key on).
  const identities = useGuestIdentityStore();
  const clientKey = data?.status === "ok" ? `${data.agency_name ?? ""}|${data.client_name ?? ""}` : "";
  const remembered = clientKey ? identities.byClient[clientKey] : undefined;
  const identity = {
    name: remembered?.name ?? null,
    email: remembered?.email ?? null,
    setIdentity: (name: string, email: string) => {
      if (clientKey) identities.setIdentity(clientKey, name, email);
    },
    // "Not you?": someone else is using this browser.
    forget: () => {
      if (clientKey) identities.forget(clientKey);
    },
  };
  const submitComment = useSubmitSharedComment(token, passcode);
  const submitApproval = useSubmitSharedApproval(token, passcode);
  const submitRequestChanges = useSubmitSharedRequestChanges(token, passcode);
  // A guest's own comment, edited (phase75).
  const editComment = useEditSharedComment(token, passcode);

  // The list's sections (review-group.ts): the posts this link was made for
  // first (direct instruction: the link opened on another post waiting for
  // review), then the project's other posts in Client Review that every
  // link also shows (phase69), then recent approvals. The page steps
  // through posts in that order. The time is read once, when the answer
  // arrives, so the list doesn't shift while it's open.
  const sentIds = useMemo(() => new Set(data?.status === "ok" ? (data.sent_ids ?? []) : []), [data]);
  const [now] = useState(() => Date.now());
  const approvedDays = data?.status === "ok" ? (data.approved_days === undefined ? DEFAULT_APPROVED_DAYS : data.approved_days) : DEFAULT_APPROVED_DAYS;
  // The other posts with the client's feedback still to be worked on, read
  // from the first answer and kept (review-group.ts), so a post commented
  // on now doesn't vanish from under them.
  const [heldSaved, setHeld] = useState<Set<string> | null>(null);
  const held = useMemo(
    () =>
      heldSaved ??
      new Set(data?.status === "ok" ? data.creatives.filter((c) => c.awaiting_rework && !sentIds.has(c.id)).map((c) => c.id) : []),
    [heldSaved, data, sentIds],
  );
  if (!heldSaved && data?.status === "ok") setHeld(held);
  const sections = useMemo(
    () => reviewSections(data?.status === "ok" ? data.creatives : [], sentIds, now, approvedDays, held),
    [data, sentIds, now, approvedDays, held],
  );
  const creatives: SharedCreative[] = useMemo(() => sections.flatMap((s) => s.items), [sections]);
  const isSent = (c: SharedCreative) => sentIds.has(c.id);
  // The project's posts in grid order (phase67); without it (an older
  // answer, or it couldn't be read), just this link's own.
  const feed: SharedFeedEntry[] =
    (data?.status === "ok" ? data.feed : null) ??
    creatives.map((c) => ({ id: c.id, stage: c.stage, reel: (c.formats?.length ? c.formats : [c.format]).includes("ig_reel") }));
  const liveLoading = data?.status === "ok" && instagram.isPending;
  // Opens, once the posts are in, on the post this link was made for (the
  // first of them still to review, if it was made for several), whatever
  // the client has done with it; a link to the whole project opens on the
  // first post still to review. Set while rendering, React's way to adjust
  // state from props.
  const [started, setStarted] = useState(false);
  if (!started && creatives.length) {
    setStarted(true);
    const toReview = (c: SharedCreative) => reviewGroup(c) === "to_review";
    const first = sentIds.size
      ? [creatives.findIndex((c) => sentIds.has(c.id) && toReview(c)), creatives.findIndex((c) => sentIds.has(c.id))].find((i) => i >= 0) ?? 0
      : creatives.findIndex(toReview);
    if (first > 0) setActiveIndex(first);
  }
  const active = creatives[activeIndex] ?? null;
  const canApprove = data?.status === "ok" && data.can_approve;
  const contacts: SharedReviewContact[] = data?.status === "ok" ? data.contacts : [];

  function goTo(index: number) {
    setActiveIndex(Math.max(0, Math.min(creatives.length - 1, index)));
    setCommentDraft("");
    setVideoMoment(null);
    setHighlightedCommentId(null);
    setVideoSeek(null);
    setMark(null);
  }

  async function postComment(name: string, email: string) {
    if (!active || !commentDraft.trim()) return;
    identity.setIdentity(name, email);
    const result = await submitComment.mutateAsync({
      creativeId: active.id,
      body: commentDraft.trim(),
      guestName: name,
      guestEmail: email,
      ...(mark
        ? // On a video, its moment too (direct instruction, 7 Dec 2026).
          { mark, slide: mark.slide ?? null, atSeconds: mark.t ?? null }
        : {
            atSeconds: videoMoment !== null && attachMoment ? videoMoment : null,
            slide: videoMoment !== null && attachMoment ? videoSlide : null,
          }),
    });
    if (result.status === "ok") {
      setCommentDraft("");
      setMark(null);
    }
    return result;
  }

  // A comment picked in the list goes to its moment in the video.
  function selectComment(id: string, t: number | null, slide?: number) {
    setHighlightedCommentId(id);
    // A pin or area on another slide goes to it too (phase184).
    if (t !== null || slide != null) setVideoSeek({ t: t ?? 0, nonce: Date.now(), slide });
  }

  async function approve(name: string, email: string) {
    if (!active) return;
    identity.setIdentity(name, email);
    return submitApproval.mutateAsync({
      creativeId: active.id,
      guestName: name,
      guestEmail: email,
    });
  }

  async function requestChanges(name: string, email: string) {
    if (!active) return;
    identity.setIdentity(name, email);
    const result = await submitRequestChanges.mutateAsync({
      creativeId: active.id,
      body: commentDraft.trim(),
      guestName: name,
      guestEmail: email,
    });
    if (result.status === "ok") setCommentDraft("");
    return result;
  }

  return {
    // The link itself, for what the page loads later (a carousel's slides).
    token,
    liveFeed,
    liveMore,
    liveLoading,
    feed,
    view,
    setView,
    data,
    isLoading,
    isError,
    passcode,
    setPasscode,
    creatives,
    sections,
    // Days of Approved posts listed; null is Always.
    approvedDays,
    // Whether this link was made for particular posts, and which.
    hasSent: sentIds.size > 0,
    isSent,
    active,
    activeIndex,
    goTo,
    canApprove,
    contacts,
    commentDraft,
    setCommentDraft,
    postComment,
    approve,
    requestChanges,
    editComment,
    posting: submitComment.isPending,
    approving: submitApproval.isPending,
    requestingChanges: submitRequestChanges.isPending,
    identity,
    videoMoment,
    setVideoMoment,
    setVideoSlide,
    attachMoment,
    setAttachMoment,
    highlightedCommentId,
    setHighlightedCommentId,
    toolMode,
    setToolMode,
    mark,
    setMark,
    videoSeek,
    selectComment,
    // The format the post is shown as: its main one unless another of its
    // formats is picked.
    shownFormat: active && viewFormat && postFormats(active).includes(viewFormat) ? viewFormat : (active?.format ?? null),
    setShownFormat: setViewFormat,
  };
}

export type ReviewController = ReturnType<typeof useReviewController>;
