"use client";

import { useEffect, useState, type ReactNode } from "react";
import { HydrationBoundary, hydrate, useQueryClient, type DehydratedState } from "@tanstack/react-query";

// Becomes true once the app has drawn in the browser for the first time.
let committed = false;

// TanStack's HydrationBoundary, plus one thing: on the first draw (the
// server's, and the browser's first pass over it) it fills in queries a
// component higher up has already started but has no data for yet, such
// as the rail asking for the post the page then reads. HydrationBoundary
// leaves those until after the page has loaded, which drew the page as
// still loading (direct instruction: the post's artwork showed late).
// Safe then because nothing is subscribed yet; later, on moving between
// pages, it's HydrationBoundary's own way as before.
export function SeedQueries({ state, children }: { state: DehydratedState; children: ReactNode }) {
  const client = useQueryClient();
  useState(() => {
    if (!committed) hydrate(client, state);
    return null;
  });
  useEffect(() => {
    committed = true;
  }, []);
  // Moving between pages, the page may have been got ready earlier, or kept
  // from last time (next.config.ts), and the post changed since. So what the
  // browser already has stays, and what it lacks is shown and then read
  // again. A link to a file doesn't change, so it's kept as sent.
  const [seed] = useState(() =>
    committed
      ? {
          ...state,
          queries: state.queries
            .filter((q) => client.getQueryData(q.queryKey) === undefined)
            .map((q) => (q.queryKey[0] === "artwork-url" ? q : { ...q, state: { ...q.state, dataUpdatedAt: 1 } })),
        }
      : state,
  );
  return <HydrationBoundary state={seed}>{children}</HydrationBoundary>;
}
