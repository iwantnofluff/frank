"use client";

import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { useArtworkThumbUrl } from "@/hooks/use-asset-signed-url";
import { NoArtIcon } from "@/components/project/ArtworkCell";
import { LowResBadge, RemovedArtIcon } from "@/components/creative-review/LowRes";
import { postTemplate, tabletOrientation } from "@/lib/post-templates";
import { postSize, type FormatSizes } from "@/lib/formats";

// An iPad's screen: 1180 × 820 (ArtworkCell's).
const TABLET_RATIO = 1180 / 820;

// A post's latest artwork, or a video's thumbnail, on a Board card and
// beside a post in the Calendar (direct instruction, 12 Dec 2026): in the
// Table's small phone, the picture its full height (direct instruction, 13
// Dec 2026; it was a square), or its small iPad for Other Content. Empty
// grey with none yet. The small copy (lib/artwork-preview).
export function PostThumb({
  artwork,
  thumbnail,
  className,
  emptyIcon = false,
  format,
  sizes,
  removed = false,
}: {
  artwork: PostArtwork | undefined;
  thumbnail: ThumbnailAsset | undefined;
  className: string;
  // With none yet, the "No artwork yet" picture in it (the Calendar's).
  emptyIcon?: boolean;
  // The post's main format and sizes, for the device's shape.
  format?: string | null;
  sizes?: FormatSizes | null;
  // The post's artwork was removed after it went live (phase219): a kept
  // low-res copy gets a badge; with nothing kept, struck through.
  removed?: boolean;
}) {
  const shown = thumbnail ?? artwork?.first;
  const video = !thumbnail && !!artwork?.first.mime_type.startsWith("video/");
  const { data: url } = useArtworkThumbUrl(shown?.storage_key);
  const t = postTemplate(format);
  const tablet = t.device === "tablet";
  const portrait = tablet && tabletOrientation(format, postSize(format, sizes), null) === "portrait";
  const ratio = !tablet ? 9 / 16 : portrait ? 1 / TABLET_RATIO : TABLET_RATIO;
  const fill = t.platform === "board" ? " whole" : t.platform === "email" ? " top" : "";
  return (
    <span
      className={`${className} artmini${shown ? "" : " artmini-none"}${tablet ? ` tablet${fill}` : ""}`}
      style={{ aspectRatio: String(ratio) }}
      title={!shown && removed ? "Artwork removed after the post went live" : undefined}
    >
      {!shown && removed && <RemovedArtIcon />}
      {!shown && !removed && emptyIcon && <NoArtIcon />}
      {shown?.original_removed_at && <LowResBadge />}
      {url &&
        (video ? (
          <video src={`${url}#t=0.1`} muted playsInline preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL
          <img src={url} alt="" loading="lazy" draggable={false} />
        ))}
    </span>
  );
}
