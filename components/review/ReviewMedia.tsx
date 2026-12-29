"use client";

import { VIDEO_FRAME_TOLERANCE } from "@/lib/annotations";
import { useEffect, useState } from "react";
import type { SharedCreative } from "@/hooks/use-shared-review";
import type { ReviewController } from "@/hooks/use-review-controller";
import { VideoPlayer, type TimelineMarker } from "@/components/creative-review/VideoPlayer";
import { commentTime, isPinAnchor, isRegionAnchor, type PinAnchor, type RegionAnchor } from "@/lib/annotations";
import { AnnotationLayer } from "@/components/creative-review/AnnotationLayer";
import { formatRatio, aspectRatioCss, opensFullInPhone, isStoryFormat } from "@/lib/formats";
import { NoArtwork } from "@/components/creative-review/NoArtwork";
import { dayMonth } from "@/lib/artwork-removal";
import { CarouselNav } from "@/components/creative-review/CarouselNav";
import { slideFrames } from "@/lib/slide-frames";
import { QuickCommentButton } from "./QuickComment";

// The image area of a post on the review link (phone and desktop): the
// artwork, a carousel's slides with arrows, or "No artwork yet".
// Pins and areas on the artwork (phase184): placing one when Pin or Area is
// picked in the comment box, on a computer only, as on the post's page.
export interface ReviewMark {
  commentId: string;
  anchor: PinAnchor | RegionAnchor;
  resolved?: boolean;
}

// Whether a post has a picture to place a pin or area on (a video takes a
// moment instead).
// Whether the post has artwork to place a pin or area on: a picture, or a
// video, paused on a frame (direct instruction, 7 Dec 2026; a video took
// only a moment before).
const placeable = (mime: string) => mime.startsWith("image/") || mime.startsWith("video/");
export function hasPictures(active: SharedCreative | null | undefined) {
  return active?.slides?.length ? active.slides.some((s) => placeable(s.mime_type)) : !!active?.asset && placeable(active.asset.mime_type);
}

export function ReviewMedia({
  active,
  controller,
  shown,
  canPlace = false,
  marks,
  reelFull = false,
}: {
  active: SharedCreative;
  controller: ReviewController;
  // Whether this layout is the one on screen — only it reports the paused
  // moment and slide (both layouts are drawn).
  shown: boolean;
  // Whether a pin or area can be placed here (a computer's layout and a
  // phone's alike, since 7 Dec 2026).
  canPlace?: boolean;
  // The pins and areas on the version shown: the team's own list, Private
  // ones included, when they're signed in; else the link's.
  marks?: ReviewMark[];
  // A Reel opens filling the drawn phone's screen (a computer's layout).
  reelFull?: boolean;
}) {
  // As the format it's shown as (FormatSwitch).
  const format = controller.shownFormat;
  const slides = active.slides?.length
    ? active.slides
    : active.asset
      ? [{ position: 1, signed_url: active.asset.signed_url, mime_type: active.asset.mime_type, filename: active.asset.filename }]
      : [];
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  // Each post starts at its first slide.
  const [indexFor, setIndexFor] = useState(active.id);
  if (indexFor !== active.id) {
    setIndexFor(active.id);
    setIndex(0);
    setDir(null);
  }
  // A comment picked on another of a carousel's video slides goes to it.
  const seek = controller.videoSeek;
  const [seekFor, setSeekFor] = useState<number | null>(null);
  if (seek && seek.nonce !== seekFor) {
    setSeekFor(seek.nonce);
    if (seek.slide && seek.slide - 1 !== index) setIndex(seek.slide - 1);
  }

  // One place per slide, so an empty slide still counts (lib/slide-frames).
  const frames = slideFrames(slides, active.slide_count);
  const at = Math.min(index, Math.max(frames.length - 1, 0));
  const slide = frames[at];
  // Every reload of the review (after a comment, say) signs the files
  // afresh; a video given a new link would start again from 0:00, so each
  // file keeps the first link it was given for the visit.
  const [firstUrls, setFirstUrls] = useState<Record<string, string>>({});
  const urlKey = slide ? `${active.id}:${slide.position}` : null;
  if (urlKey && slide?.signed_url && !firstUrls[urlKey]) {
    setFirstUrls((m) => ({ ...m, [urlKey]: slide.signed_url! }));
  }
  const stableSrc = (urlKey && firstUrls[urlKey]) || slide?.signed_url || null;
  // Already signed server-side; load every image up front so the next
  // slide is ready when its arrow is pressed.
  const joined = slides.filter((s) => s.signed_url && s.mime_type.startsWith("image/")).map((s) => s.signed_url).join("\n");
  useEffect(() => {
    for (const u of joined.split("\n")) if (u) new Image().src = u;
  }, [joined]);

  // The pins and areas on this slide of the version shown.
  const allMarks: ReviewMark[] =
    marks ??
    active.comments.flatMap((c) =>
      c.on_shown_version && (isPinAnchor(c.anchor) || isRegionAnchor(c.anchor))
        ? [{ commentId: c.id, anchor: c.anchor as PinAnchor | RegionAnchor, resolved: !!c.resolved }]
        : [],
    );
  const position = slide?.position ?? at + 1;
  const here = allMarks.filter((m) => (m.anchor.slide ?? 1) === position);
  const draft = controller.mark && (controller.mark.slide ?? 1) === position ? controller.mark : null;

  if (!frames.length) {
    return active.artwork_removed_at ? (
      <NoArtwork
        format={format}
        sizes={active.sizes}
        title="Artwork removed"
        note={`Removed on ${dayMonth(active.artwork_removed_at)}, after the ${controller.word.lower} went live. Its copy and comments are kept.`}
      />
    ) : (
      <NoArtwork
        format={format}
        sizes={active.sizes}
        note={`The agency hasn't uploaded the artwork for this ${controller.word.lower} yet.`}
        top={slideTextTop(active.slide_text?.[0])}
      />
    );
  }
  return (
    <>
      {!slide ? (
        <NoArtwork format={format} sizes={active.sizes} note={`Slide ${at + 1} has no artwork yet.`} top={slideTextTop(active.slide_text?.[at])} />
      ) : !slide.signed_url ? (
        <div className="ig-noasset">No preview available</div>
      ) : slide.mime_type.startsWith("video/") ? (
        // A timeline with a marker per comment made at a moment; pausing
        // sets the moment a new comment is attached to (phase34).
        <VideoPlayer
          key={`${active.id}:${slide.position}`}
          src={stableSrc!}
          ratio={formatRatio(format, active.sizes)}
          expandable={opensFullInPhone(format)}
          // In the drawn phone on a computer, filling its screen from the
          // start (direct instruction, 10 Dec 2026).
          startFull={reelFull}
          // A video's thumbnail as its cover until it plays, as the
          // platform shows it (phase118, direct instruction): the first
          // slide only.
          cover={slide.position === 1 ? (active.thumbnail?.signed_url ?? null) : null}
          // Only this slide's comments, when it's one video of several.
          markers={active.comments.flatMap((c) => {
            const t = commentTime(c.anchor);
            if (t === null || ((c.anchor as { slide?: number } | null)?.slide ?? 1) !== slide.position) return [];
            return [{ commentId: c.id, t, kind: c.anchor?.type === "time" ? "time" : "pin", author: c.author_name, body: c.body } as TimelineMarker];
          })}
          highlightedCommentId={controller.highlightedCommentId}
          onMarker={controller.setHighlightedCommentId}
          seek={controller.videoSeek}
          onMoment={
            shown
              ? (t) => {
                  controller.setVideoMoment(t);
                  controller.setVideoSlide(frames.length > 1 ? slide.position : null);
                }
              : undefined
          }
          // Pin or Area pauses it, to place one on the frame, kept with that
          // moment, as on the post's page; paused, a frame's own pins and
          // areas show on it (direct instruction, 7 Dec 2026).
          pauseNow={shown && canPlace && controller.toolMode !== null}
          overlay={(t, paused) => {
            const near = (a: { t?: number }) => Math.abs((a.t ?? 0) - t) < VIDEO_FRAME_TOLERANCE;
            const frameMarks = paused ? here.filter((m) => near(m.anchor)) : [];
            return (
              <AnnotationLayer
                mode={paused && shown && canPlace ? controller.toolMode : null}
                pins={frameMarks.flatMap((m) => (m.anchor.type === "pin" ? [{ ...m.anchor, commentId: m.commentId, resolved: m.resolved }] : []))}
                regions={frameMarks.flatMap((m) => (m.anchor.type === "region" ? [{ ...m.anchor, commentId: m.commentId, resolved: m.resolved }] : []))}
                nextNumber={allMarks.length + 1}
                highlightedCommentId={controller.highlightedCommentId}
                draft={paused && draft && near(draft) ? draft : null}
                onSelect={controller.setHighlightedCommentId}
                onPlace={(anchor) =>
                  controller.setMark({
                    ...anchor,
                    t: Math.round(t * 100) / 100,
                    ...(frames.length > 1 ? { slide: slide.position } : {}),
                  })
                }
              />
            );
          }}
        />
      ) : (
        // The image and its pins share one box the image's size, as on
        // the post's page.
        <div className="ig-frame">
          {/* eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL */}
          <img
            key={slide.position}
            className={dir ? `car-in-${dir}` : undefined}
            src={slide.signed_url}
            alt={active.name}
            // The format's shape until the image's own is known. Its width is
            // the stylesheet's, full, or on an iPad's board as large as fits
            // whole (found 29 Dec 2026: set here, it won over that).
            style={{ aspectRatio: `auto ${aspectRatioCss(format, active.sizes)}` }}
          />
          {/* Comment, over the top right, on a phone (QuickComment). */}
          <QuickCommentButton className="over-image" />
          <AnnotationLayer
            mode={shown && canPlace ? controller.toolMode : null}
            pins={here.flatMap((m) => (m.anchor.type === "pin" ? [{ ...m.anchor, commentId: m.commentId, resolved: m.resolved }] : []))}
            regions={here.flatMap((m) => (m.anchor.type === "region" ? [{ ...m.anchor, commentId: m.commentId, resolved: m.resolved }] : []))}
            // Shown on the one placed until it's posted; the saved one is
            // numbered by the database, after every pin and area on the
            // version.
            nextNumber={allMarks.length + 1}
            highlightedCommentId={controller.highlightedCommentId}
            draft={draft}
            onSelect={controller.setHighlightedCommentId}
            onPlace={(anchor) => controller.setMark(frames.length > 1 ? { ...anchor, slide: slide.position } : anchor)}
          />
        </div>
      )}
      <CarouselNav
        index={at}
        count={frames.length}
        onChange={(i) => {
          setDir(i > at ? "next" : "prev");
          setIndex(i);
          controller.setVideoMoment(null);
        }}
        overVideo={!!slide?.mime_type.startsWith("video/")}
        story={isStoryFormat(format)}
      />
    </>
  );
}

// Text on Image where the artwork goes, until there is some (direct
// instruction), read only, as the caption is on a review link. Named, as
// on the post's page.
function slideTextTop(text: string | undefined) {
  return text?.trim() ? (
    <div className="noart-toi">
      <span className="noart-lbl">Text on Image</span>
      {text}
    </div>
  ) : undefined;
}
