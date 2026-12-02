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

// The width below which a table's filters fold into one Filters button
// (direct instruction): wider than NARROW_QUERY, as the toolbar grew a
// Languages filter (phase187) and wrapped at 1,280px, and with Save as New
// View showing, at 1,440px too. It all fits on one line from 1,600px.
export const FILTERS_QUERY = "(max-width: 1599px)";

function subscribeFilters(onChange: () => void) {
  const mq = window.matchMedia(FILTERS_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}

export function useFoldedFilters() {
  return useSyncExternalStore(
    subscribeFilters,
    () => window.matchMedia(FILTERS_QUERY).matches,
    () => false,
  );
}
