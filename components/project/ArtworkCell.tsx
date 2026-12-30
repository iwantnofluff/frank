"use client";

import { LowResBadge, RemovedArtIcon } from "@/components/creative-review/LowRes";
import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { useArtworkThumbUrl } from "@/hooks/use-asset-signed-url";
import { useState } from "react";
import { postSize, type FormatSizes } from "@/lib/formats";
import { miniFrame } from "@/lib/post-templates";

// The table's Creative cell (direct instruction): a small phone with the
// post's thumbnail (phase118) or its artwork, a video's first frame, at
// half the row's height and laid over the cell so the row is never taller
// for it; the file name under it; hovering opens the larger preview. Work
// with no phone on its own in a thin border (direct instruction, 30 Dec
// 2026), a web page in its window.
export function ArtworkCell({
  artwork,
  thumbnail,
  after,
  format,
  sizes,
}: {
  artwork: PostArtwork;
  thumbnail?: ThumbnailAsset;
  // At the bottom left: a video's Add Thumbnail, while it has none.
  after?: React.ReactNode;
  // The post's main format and chosen sizes, for the device's shape.
  format?: string | null;
  sizes?: FormatSizes | null;
}) {
  // The artwork's own shape, once its image has loaded.
  const [natural, setNatural] = useState<number | null>(null);
  const mini = miniFrame(format, postSize(format, sizes), natural);
  const shown = thumbnail ?? artwork.first;
  const video = !thumbnail && artwork.first.mime_type.startsWith("video/");
  // The small copy (lib/artwork-preview.ts): the cell is a few dozen pixels.
  const { data: url } = useArtworkThumbUrl(shown.storage_key);
  // Its original removed, the small copy kept (phase219).
  const lowRes = !!shown.original_removed_at;
  return (
    <span className="artcell">
      {/* Its version, as Caption/Copy's (direct instruction). */}
      <span className="cc-v">V{artwork.versionNo}</span>
      <span className={`artmini${mini.className}`} style={{ aspectRatio: String(mini.ratio) }}>
        {lowRes && <LowResBadge />}
        {url &&
          (video ? (
            <video src={`${url}#t=0.1`} muted playsInline preload="metadata" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL
            <img
              src={url}
              alt=""
              loading="lazy"
              decoding="async"
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth && img.naturalHeight) setNatural(img.naturalWidth / img.naturalHeight);
              }}
            />
          ))}
      </span>
      <span className="artname">
        <span className="artname-f">{artwork.names[0]}</span>
        {artwork.names.length > 1 && <span className="tdim">+{artwork.names.length - 1}</span>}
      </span>
      {/* Under it, as the other columns' buttons are. */}
      {after}
    </span>
  );
}

// The same cell with no artwork yet (direct instruction, 13 Dec 2026): the
// small device, empty and grey, in the post's shape, its Add buttons under
// it; hovering opens the preview's empty phone ("No artwork yet").
export function EmptyArtworkCell({
  format,
  sizes,
  removed = false,
  children,
}: {
  format?: string | null;
  sizes?: FormatSizes | null;
  // Removed after the post went live, nothing kept (phase219): struck
  // through, never "No artwork yet".
  removed?: boolean;
  children?: React.ReactNode;
}) {
  const mini = miniFrame(format, postSize(format, sizes), null);
  return (
    <span className="artcell artcell-empty">
      {/* The "No artwork yet" picture, small, in it (13 Dec 2026). */}
      <span
        className={`artmini artmini-none${mini.className}`}
        title={removed ? "Artwork removed after it went live" : undefined}
        style={{ aspectRatio: String(mini.ratio) }}
      >
        {removed ? <RemovedArtIcon /> : <NoArtIcon />}
      </span>
      {children}
    </span>
  );
}

// The "No artwork yet" picture (NoArtwork's), for a small empty device or
// square: in the table's Creative cell and the Calendar.
export function NoArtIcon() {
  return (
    <svg className="noart-ic" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 15l5-5 4 4 3-3 6 6" />
      <circle cx="9" cy="9" r="1.4" />
    </svg>
  );
}
