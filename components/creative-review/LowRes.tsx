// A post whose original artwork was removed after it went live, a 400px
// copy kept in its place (phase219, decided directly 13 Dec 2026). Over the
// picture on the post's page and in the hover, a note saying so; on the
// small phones of the Board, Calendar and Table, a badge.

const clock = (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export function LowResNote({ text }: { text: string }) {
  return (
    <div className="lowres-note" role="note">
      {clock}
      <span>{text}</span>
    </div>
  );
}

export const LOW_RES_TITLE = "Original removed after the post went live; a low-res copy is kept";

export function LowResBadge() {
  return (
    <span className="lowres-badge" title={LOW_RES_TITLE}>
      {clock}
    </span>
  );
}

// "Artwork removed", with nothing kept (a video, or before phase219): the
// "No artwork yet" picture struck through, so the two never look alike.
export function RemovedArtIcon() {
  return (
    <svg className="noart-ic removed" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <path d="M3 15l5-5 4 4 3-3 6 6" />
      <path d="M4 3l17 18" />
    </svg>
  );
}
