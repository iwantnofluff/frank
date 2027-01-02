"use client";

import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { useArtworkThumbUrl } from "@/hooks/use-asset-signed-url";
import { NoArtIcon } from "@/components/project/ArtworkCell";
import { LowResBadge, RemovedArtIcon } from "@/components/creative-review/LowRes";
import { useState } from "react";
import { miniFrame } from "@/lib/post-templates";
import { postSize, type FormatSizes } from "@/lib/formats";

// A post's latest artwork, or a video's thumbnail, on a Board card and
// beside a post in the Calendar (direct instruction, 12 Dec 2026): in the
// Table's small phone, the picture its full height (direct instruction, 13
// Dec 2026; it was a square), or on its own for work with no phone. Empty
// grey with none yet. The small copy (lib/artwork-preview).
export function PostThumb({
  artwork,
  thumbnail,
  className,
  emptyIcon = false,
  format,
  sizes,
  removed = false,
  instead,
  fit = false,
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
  // A picture for when there's none here to show: the post's on Instagram.
  instead?: string | null;
  // The whole of it, in its own shape, whatever the format (the Timeline's).
  fit?: boolean;
}) {
  const kept = thumbnail ?? artwork?.first;
  // A picture reads better than a video's first moment, too.
  const other = instead && (!kept || (!thumbnail && artwork?.first.mime_type.startsWith("video/"))) ? instead : null;
  const shown = other ? undefined : kept;
  const video = !thumbnail && !!artwork?.first.mime_type.startsWith("video/");
  const { data: url } = useArtworkThumbUrl(shown?.storage_key);
  const [natural, setNatural] = useState<number | null>(null);
  const mini = miniFrame(format, postSize(format, sizes), natural, fit);
  return (
    <span
      className={`${className} artmini${shown || other ? "" : " artmini-none"}${mini.className}`}
      style={{ aspectRatio: String(mini.ratio) }}
      title={!shown && !other && removed ? "Artwork removed after it went live" : undefined}
    >
      {!shown && !other && removed && <RemovedArtIcon />}
      {!shown && !other && !removed && emptyIcon && <NoArtIcon />}
      {shown?.original_removed_at && <LowResBadge />}
      {/* eslint-disable-next-line @next/next/no-img-element -- Instagram's own short-lived link */}
      {other && <img src={other} alt="" loading="lazy" draggable={false} />}
      {url && shown &&
        (video ? (
          <video
            src={`${url}#t=0.1`}
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const { videoWidth: w, videoHeight: h } = e.currentTarget;
              if (fit && w && h) setNatural(w / h);
            }}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- a short-lived signed URL
          <img
            src={url}
            alt=""
            loading="lazy"
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth && img.naturalHeight) setNatural(img.naturalWidth / img.naturalHeight);
            }}
          />
        ))}
    </span>
  );
}
