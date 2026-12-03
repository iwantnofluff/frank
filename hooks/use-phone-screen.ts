"use client";

import { useSyncExternalStore } from "react";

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
export const NARROW_QUERY = "(max-width: 1250px)";

function subscribeNarrow(onChange: () => void) {
  const mq = window.matchMedia(NARROW_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function useNarrowScreen() {
  return useSyncExternalStore(
    subscribeNarrow,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}
