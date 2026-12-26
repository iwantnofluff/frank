"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";

type Options = NonNullable<Parameters<ReturnType<typeof useRouter>["prefetch"]>[1]>;

// Gets a whole page ready ahead of its click, not only its loading screen
// (Next's own default). It matters more than the trip it saves: once a
// loading screen shows, React keeps it up for 300ms however soon the page
// is ready, so every click cost that much.
export function useWarmRoute() {
  const router = useRouter();
  return useCallback((href: string) => router.prefetch(href, { kind: "full" } as Options), [router]);
}
