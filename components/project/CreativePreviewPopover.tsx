"use client";

import { useThumbnailVersions, type ThumbnailAsset } from "@/hooks/use-thumbnails";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useCopyVersions } from "@/hooks/use-copy-versions";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { aspectRatioCss, formatsLabel, isStoryFormat, postFormats, postSize } from "@/lib/formats";
import { useCreativeVersions, versionSlides } from "@/hooks/use-creative-versions";
import { useArtworkThumbUrl, useArtworkUrl } from "@/hooks/use-asset-signed-url";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import { NoArtwork } from "@/components/creative-review/NoArtwork";
import type { CreativeListRow } from "@/hooks/use-creatives";
import { usePathname } from "next/navigation";
import { useProject } from "@/hooks/use-project";
import { useClientLogoUrl } from "@/hooks/use-client-logo-url";
import { useClientInstagramFeed, useInstagramConnections } from "@/hooks/use-instagram";
import { PlatformPost } from "@/components/creative-review/PlatformPost";
import { LowResNote } from "@/components/creative-review/LowRes";
import { postTemplate } from "@/lib/post-templates";
import { plainFit } from "@/lib/plain-fit";

// A web page's window in the preview, a fixed size.
const POP_LONG = 540;
const POP_SHORT = 375;
// Work on its own: the most it's drawn at.
const PLAIN_W = 480;
const PLAIN_H = 520;

function relativeTime(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
}

// Ports frank-prototype.html's #evpop/showPreview — hovering a creative
// (in the calendar table or the calendar grid) shows this, in a phone, with
// its real artwork (or "no artwork yet"). Only real data:
// name, stage/exception, real open-comment count, the real caption (latest
// copy_versions row, fetched here on demand rather than for every visible
// row), and a real "published X ago" once creatives.published_at is set.
// No fabricated likes/views — the prototype's own numbers there
// (`nfmt(400+hash(name)%2400)`) have no schema backing at all.
export type PreviewedPost = Pick<CreativeListRow, "id" | "name" | "format" | "formats" | "sizes" | "artwork_removed_at" | "published_at">;

export function CreativePreviewPopover({
  creative,
  projectId: givenProjectId,
  client,
  anchorRect,
  through = false,
  clear = false,
  version = null,
  onMouseEnter,
  onMouseLeave,
  hint,
}: {
  creative: PreviewedPost;
  // The post's project, where the page isn't it (Notifications).
  projectId?: string;
  // Its client, when already known, so the post's account shows at once.
  client?: { id: string; name: string; logoUrl: string | null };
  anchorRect: DOMRect;
  // The pointer goes through it, to what it covers.
  through?: boolean;
  // Never over what it's opened from (the Timeline's versions).
  clear?: boolean;
  // An earlier version's number (the Timeline's); the latest otherwise.
  version?: number | null;
  // What the table already has (direct instruction, 12 Dec 2026: the
  // preview showed late): the post's latest artwork, video thumbnail and
  // copy, so it opens on them rather than asking for them again. Its own
  // queries still run, and take over once they answer.
  hint?: { artwork?: PostArtwork; thumbnail?: ThumbnailAsset; copyFields?: Record<string, string> };
  // Lets the popover itself keep the preview open while the pointer is
  // over the card, and hand back to the caller's own hide-delay once it
  // leaves — see ProjectCalendarTable's cancelHide/scheduleHide.
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
}) {
  const { data: copyVersions } = useCopyVersions(creative.id);
  // Shown on a project's own page: its client's logo beside the handle.
  const pathProjectId = usePathname().match(/^\/projects\/([^/]+)/)?.[1] ?? "";
  const projectId = givenProjectId ?? pathProjectId;
  const { data: project } = useProject(projectId);
  const clientId = client?.id ?? project?.client_id;
  const readLogoUrl = useClientLogoUrl(client?.logoUrl ? undefined : clientId);
  const clientLogoUrl = client?.logoUrl ?? readLogoUrl;
  // Its Instagram handle and picture once the client's connected, as the
  // post's page shows (direct instruction, 13 Dec 2026); its name and logo
  // until then. The handle from the connection, at once; the picture from
  // the feed, as Instagram's own picture links expire.
  const { data: connections } = useInstagramConnections();
  const handle = connections?.find((c) => c.client_id === clientId)?.username;
  const { data: igPages } = useClientInstagramFeed(handle ? clientId : null);
  const igFirst = igPages?.pages[0];
  const igPicture = igFirst?.status === "ok" ? igFirst.feed.profile.pictureUrl : null;
  const { data: versions, isPending: versionsPending } = useCreativeVersions(creative.id);
  // A video's thumbnail shows instead of the video, when it has one
  // (phase118, decided directly).
  const { data: thumbnails } = useThumbnailVersions(creative.id);
  const fetched = !versionsPending;
  const row = version === null ? versions?.[0] : versions?.find((v) => v.version_no === version);
  // The thumbnail is the latest's.
  const thumb = (version !== null ? null : fetched ? thumbnails?.find((t) => t.asset)?.asset : hint?.thumbnail) ?? null;
  const art = thumb ?? (fetched ? versionSlides(row)[0]?.asset : hint?.artwork?.first) ?? null;
  const { data: artUrl } = useArtworkUrl(art?.storage_key);
  // The table's small copy, already loaded for its cell, shown at once;
  // the full one in its place the moment it has loaded.
  const { data: smallUrl } = useArtworkThumbUrl(art?.storage_key);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!artUrl || loadedUrl === artUrl) return;
    const img = new Image();
    img.onload = () => setLoadedUrl(artUrl);
    img.src = artUrl;
  }, [artUrl, loadedUrl]);
  const shownUrl = artUrl && loadedUrl === artUrl ? artUrl : (smallUrl ?? artUrl);

  const latestCopy = copyVersions?.[0] ?? (hint?.copyFields ? { fields: hint.copyFields } : undefined);
  // A Story fills the phone's screen, its account laid over it, as the
  // Review page draws one (direct instruction); everything else as there too.
  const story = isStoryFormat(creative.format);
  // As the Review page draws them: a web page in its window, work with no
  // phone on its own (direct instruction, 30 Dec 2026), the rest in the phone.
  const template = postTemplate(creative.format);
  const tablet = template.device === "desktop";
  const plain = template.device === "plain";
  const [natural, setNatural] = useState<number | null>(null);
  const size = postSize(creative.format, creative.sizes);
  const fit = plain
    ? plainFit({ ratio: natural ?? (size ? size.w / size.h : 1), w: PLAIN_W, h: PLAIN_H, email: template.platform === "email", longW: 380 })
    : null;

  // Positioned from its real measured size, re-measured as the caption and
  // comments load in — a fixed 340px guess ran it off the bottom of the
  // screen once the real card turned out taller.
  const ref = useRef<HTMLDivElement>(null);
  useViewportFit(ref, anchorRect, { side: "beside", clear });

  const header = (
    <div className="pp-h">
      <span className="pp-av">
        {clientLogoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
          <img src={clientLogoUrl} alt="" />
        ) : (
          <i />
        )}
      </span>
      <div>
        <b>{creative.name}</b>
        <span>{formatsLabel(postFormats(creative))}</span>
      </div>
    </div>
  );

  // The post's latest artwork (its first slide), or the review page's own
  // "no artwork yet" while there isn't any (direct instruction).
  const media = (
    <>
      {art?.mime_type.startsWith("video/") && artUrl ? (
        // Its format's shape from the start (direct instruction: a Reel's
        // phone drew small, then grew once the video had loaded).
        <video
          src={`${artUrl}#t=0.1`}
          muted
          playsInline
          preload="metadata"
          style={{ aspectRatio: aspectRatioCss(creative.format, creative.sizes), objectFit: "cover" }}
        />
      ) : art && shownUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
        <img
          src={shownUrl}
          alt={creative.name}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) setNatural(img.naturalWidth / img.naturalHeight);
        }}
          // A thumbnail in the video's shape.
          style={thumb ? { aspectRatio: aspectRatioCss(creative.format, creative.sizes), objectFit: "cover" } : undefined}
        />
      ) : art || (versionsPending && !hint) ? (
        <div className="pp-loading" style={{ aspectRatio: aspectRatioCss(creative.format, creative.sizes) }} />
      ) : (
        <NoArtwork
          format={creative.format}
          sizes={creative.sizes}
          title={creative.artwork_removed_at ? "Artwork removed" : undefined}
        />
      )}
      {/* Its original removed, a low-res copy kept (phase219). */}
      {art?.original_removed_at && <LowResNote text="Original removed after going live · low-res copy" />}
    </>
  );
  const published = creative.published_at ? (
    <div className="pp-published">Published {relativeTime(creative.published_at)}</div>
  ) : (
    <div className="pp-pending">Not published yet</div>
  );

  return (
    // In the phone (direct instruction): a small version of the Feed
    // Preview's frame, the stage strip at the top of its screen.
    <div
      ref={ref}
      className={`evpop on phonepop${story ? " story" : ""}${tablet ? " tabletpop" : ""}${plain ? ` plainpop${fit?.long ? " long" : ""}` : ""}${through ? " through" : ""}`}
      // The window's width, from its screen's (and 10px of frame each side);
      // work on its own, in its own shape.
      style={
        tablet
          ? ({ width: POP_LONG + 20, "--screen-h": `${POP_SHORT}px` } as CSSProperties)
          : fit
            ? ({ width: Math.max(fit.w, 240) + 2, "--plain-w": `${fit.w}px`, "--plain-h": `${PLAIN_H}px` } as CSSProperties)
            : undefined
      }
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {!plain && <span className="phonepop-notch" aria-hidden="true" />}
      {/* No stage strip (direct instruction, 12 Dec 2026): the hover is to
          see the post at a glance; its stage is beside it already. */}
      {/* Everything under the stage strip scrolls inside the phone, which
          keeps a fixed height (direct instruction). */}
      {/* On a web page's window, the post's name stays put above its screen. */}
      {tablet && header}
      <div className="phonepop-scroll">
        {/* In a phone, the platform's own post alone: no name-and-logo
            header above it (direct instruction, 12 Dec 2026), its account
            already at the post's top. A Story fills the phone's screen as on
            the Review page, its account over it and the reply bar below
            (reported directly, 25 Dec 2026: its phone stopped at the
            artwork, shorter than every other post's). */}
        <PlatformPost
          format={creative.format}
          frame={story ? "phone" : "card"}
          accountName={client?.name ?? project?.clients?.name ?? "Client"}
          avatarUrl={clientLogoUrl ?? null}
          instagram={handle ? { username: handle, pictureUrl: igPicture } : null}
          media={media}
          // A carousel's dots, as Instagram shows one in the feed.
          slideCount={fetched ? versionSlides(row).length : undefined}
          fields={latestCopy?.fields}
          footer={published}
        />
      </div>
    </div>
  );
}
