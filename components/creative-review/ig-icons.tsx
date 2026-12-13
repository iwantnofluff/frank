// Instagram's own action icons, as its app draws them today (direct
// instruction, 13 Dec 2026, from a screenshot of a post): a heart, a round
// speech bubble with its tail at the bottom right, Repost's two arrows, the
// paper plane and the bookmark. Drawn here, one set, wherever an Instagram
// post or its reply bar shows them.

export function IgHeart({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20.6c-.3 0-8.6-4.9-9.6-10.1C1.7 6.9 4 4 7.2 4c2 0 3.6 1.1 4.8 2.9C13.2 5.1 14.8 4 16.8 4c3.2 0 5.5 2.9 4.8 6.5-1 5.2-9.3 10.1-9.6 10.1z" />
    </svg>
  );
}

export function IgComment({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M19.8 16.5A9 9 0 1 0 16.5 19.8L21 21z" />
    </svg>
  );
}

export function IgRepost({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M17 2.5l3 3-3 3" />
      <path d="M4 11.5v-2a4 4 0 0 1 4-4h12" />
      <path d="M7 21.5l-3-3 3-3" />
      <path d="M20 12.5v2a4 4 0 0 1-4 4H4" />
    </svg>
  );
}

export function IgSend({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M21.5 2.5L2.5 9.4l7.8 3.5 3.5 7.8z" />
      <path d="M21.5 2.5L10.3 12.9" />
    </svg>
  );
}

export function IgSave({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M18.5 20.5L12 14.6l-6.5 5.9v-17h13z" />
    </svg>
  );
}
