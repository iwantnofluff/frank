"use client";

import { keepPreviousData, queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";

// A post's final asset link (phase126): where the finished creative is, a
// Google Drive folder say. The team's only; one a post. Its final
// thumbnail's (phase198, decided directly 7 Dec 2026) works the same way,
// in its own table.
export type LinkKind = "asset" | "thumbnail";
const TABLE: Record<LinkKind, "creative_asset_links" | "creative_thumbnail_links"> = {
  asset: "creative_asset_links",
  thumbnail: "creative_thumbnail_links",
};

export function useAssetLink(creativeId: string | undefined, enabled = true, kind: LinkKind = "asset") {
  return useQuery({
    queryKey: [`${kind}-link`, creativeId],
    queryFn: async (): Promise<string | null> => {
      const { data, error } = await createClient().from(TABLE[kind]).select("url").eq("creative_id", creativeId!).maybeSingle();
      if (error) throw error;
      return (data?.url as string | undefined) ?? null;
    },
    enabled: !!creativeId && enabled,
  });
}

// A table's posts' links, by post.
export function assetLinksByCreativeQuery(creativeIds: string[], enabled = true, kind: LinkKind = "asset") {
  return queryOptions({
    queryKey: [`${kind}-links`, [...creativeIds].sort()],
    queryFn: async (): Promise<Record<string, string>> => {
      const { data, error } = await createClient().from(TABLE[kind]).select("creative_id, url").in("creative_id", creativeIds);
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r) => [r.creative_id as string, r.url as string]));
    },
    enabled: enabled && creativeIds.length > 0,
  });
}

export function useAssetLinksByCreative(creativeIds: string[], enabled = true, kind: LinkKind = "asset") {
  return useQuery({ ...assetLinksByCreativeQuery(creativeIds, enabled, kind), placeholderData: keepPreviousData });
}

// Saved, replaced, or with nothing, removed.
export function useSaveAssetLink(creativeId: string, kind: LinkKind = "asset") {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (url: string) => {
      const supabase = createClient();
      const link = url.trim();
      if (!link) {
        const { error } = await supabase.from(TABLE[kind]).delete().eq("creative_id", creativeId);
        if (error) throw error;
        return;
      }
      if (!/^https?:\/\//i.test(link)) throw new Error("Paste the whole link, starting with https://");
      const {
        data: { user },
      } = await signedInUser(supabase);
      const { data, error } = await supabase
        .from(TABLE[kind])
        .upsert({ creative_id: creativeId, url: link, updated_by: user?.id ?? null, updated_at: new Date().toISOString() }, { onConflict: "creative_id" })
        .select("creative_id")
        .maybeSingle();
      if (error) throw error;
      if (!data) throw new Error("You can't change this post's link.");
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [`${kind}-link`, creativeId], refetchType: "all" });
      await queryClient.invalidateQueries({ queryKey: [`${kind}-links`], refetchType: "all" });
    },
  });
}
