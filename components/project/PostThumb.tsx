"use client";

import type { PostArtwork } from "@/hooks/use-artwork-by-creative";
import type { ThumbnailAsset } from "@/hooks/use-thumbnails";
import { useArtworkThumbUrl } from "@/hooks/use-asset-signed-url";

// A post's latest artwork, or a video's thumbnail, as a small square: on
// a Board card and beside a post in the Calendar (direct instruction, 12
// Dec 2026). Empty grey with none yet. The small copy (lib/artwork-preview).
export function PostThumb({ artwork, thumbnail, className }: { artwork: PostArtwork | undefined; thumbnail: ThumbnailAsset | undefined; className: string }) {
  const shown = thumbnail ?? artwork?.first;
  const video = !thumbnail && !!artwork?.first.mime_type.startsWith("video/");
  const { data: url } = useArtworkThumbUrl(shown?.storage_key);
  return (
    <span className={className} aria-hidden="true">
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
