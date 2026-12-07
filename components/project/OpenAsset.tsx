"use client";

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
