"use client";

import { useLayoutEffect } from "react";
import { hydrate, useQueryClient, type DehydratedState } from "@tanstack/react-query";

// Puts what the server read for the page (lib/page-seed.ts) in place as the
// page starts in the browser: after its first draw, which must match the
// server's (dates, sizes and what this browser remembers all differ there),
// but before it shows and before any query asks for itself, since those
// begin a step later. So the page is drawn complete, with nothing fetched.
export function SeedOnStart({ state }: { state: DehydratedState }) {
  const client = useQueryClient();
  useLayoutEffect(() => {
    hydrate(client, state);
    // Once, for the page it was read for.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}
