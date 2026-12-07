"use client";

import { useDownloadThumbnail, type ThumbnailAsset } from "@/hooks/use-thumbnails";

// A post's final asset (phase126, direct instruction): Frank's green pill,
// Final Asset with the arrow, opening its link (a Google Drive folder, say)
// in a new tab. The team's only.
// Final Thumbnail (phase198, decided directly 7 Dec 2026) is the same pill,
// its own name.
export function OpenAsset({ url, className = "", label = "Final Asset" }: { url: string; className?: string; label?: string }) {
  return (
    <a
      className={`tpending-btn approve asset-open ${className}`.trim()}
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      title={url}
      onClick={(e) => e.stopPropagation()}
    >
      {label}
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7 17L17 7M9 7h8v8" />
      </svg>
    </a>
  );
}

// Final Thumbnail (phase198): the link saved for it, or, with none, the
// latest thumbnail in Frank to download (decided directly, 7 Dec 2026), a
// still picked from the video included. The team's only.
export function FinalThumbnail({ url, asset, className = "" }: { url: string | null | undefined; asset: ThumbnailAsset | null | undefined; className?: string }) {
  const download = useDownloadThumbnail();
  if (url) return <OpenAsset url={url} label="Final Thumbnail" className={className} />;
  if (!asset) return null;
  return (
    <button
      type="button"
      className={`tpending-btn approve asset-open ${className}`.trim()}
      title={`Download ${asset.filename}`}
      disabled={download.isPending}
      onClick={(e) => {
        e.stopPropagation();
        download.mutate(asset);
      }}
    >
      Final Thumbnail
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v12M7 12l5 5 5-5M5 20h14" />
      </svg>
    </button>
  );
}
