"use client";

import type { QueryClient } from "@tanstack/react-query";

// After a post's copy, Text on Image or VO is saved: its language filled
// in by Frank while it's blank (phase188, app/api/ai/detect-language).
// Never awaited, never in the way of the save; the post's and its table's
// data refreshed if it was filled.
export function detectLanguage(queryClient: QueryClient, creativeId: string, projectId?: string | null) {
  void fetch("/api/ai/detect-language", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ creativeId }),
  })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { saved?: boolean } | null) => {
      if (!data?.saved) return;
      void queryClient.invalidateQueries({ queryKey: ["creative", creativeId] });
      void queryClient.invalidateQueries({ queryKey: projectId ? ["creatives", projectId] : ["creatives"] });
    })
    .catch(() => {});
}
