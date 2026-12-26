"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { NotifiedPost } from "@/components/app-shell/NotificationPreview";

// What a post's preview on hover is drawn from, by id, for a list that
// holds less than that (the Report's). A post deleted since isn't in it.
export function usePreviewPosts(ids: string[]) {
  const key = [...ids].sort();
  return useQuery({
    queryKey: ["preview-posts", key],
    enabled: key.length > 0,
    queryFn: async (): Promise<Map<string, NotifiedPost>> => {
      const { data, error } = await createClient()
        .from("creatives")
        .select("id, name, format, formats, sizes, artwork_removed_at, published_at, project:projects(id, name, client:clients(id, name, logo_asset_id))")
        .in("id", key);
      if (error) throw error;
      return new Map((data as unknown as NotifiedPost[]).map((p) => [p.id, p]));
    },
  });
}
