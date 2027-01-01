"use client";

import { useCallback, useSyncExternalStore } from "react";

// The visitor's own screen picks the layout (direct instruction): a phone's
// browser gets the phone layout, anything wider the desktop one. The same
// width on the review link and in Frank itself. The server renders the
// desktop layout; a phone switches as the page starts.
export const PHONE_QUERY = "(max-width: 899px)";

function subscribe(onChange: () => void) {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function usePhoneScreen() {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
}

// A narrower window (direct instruction, 2 Dec 2026: a laptop with a side
// panel open): the width below which the tables and headers tighten up.
// The same as the CSS's own @media (max-width: 1250px).
// That much wider when Frank is larger (phase260), as the CSS's is too.
const NARROW_PX = 1250;

export function useNarrowScreen(scale: number) {
  const query = `(max-width: ${Math.round(NARROW_PX * scale)}px)`;
  const subscribeNarrow = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(query).matches,
    () => false,
  );
}
