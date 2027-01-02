"use client";

import { keepPreviousData, queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

export interface PostArtwork {
  // The latest version's number, shown above it as V1 (direct instruction).
  versionNo: number;
  // The latest version's file names, in slide order.
  names: string[];
  // Its first file, for the cell's small phone (direct instruction); when
  // its original was removed, leaving its 400px copy (phase219).
  first: { storage_key: string; mime_type: string; original_removed_at: string | null };
  // Every version with a file, newest first, for the Timeline's stacks.
  versions: { versionNo: number; first: PostArtwork["first"] }[];
}

// The calendar table's "Creative" column (direct instruction): each post's
// latest creative version, its file names in slide order and its first
// file — batched for the whole project in one query, same shape as
// useLatestFeedbackByCreative. A post with no version, or whose latest
// version has no readable file, is left out.
export function artworkByCreativeQuery(creativeIds: string[]) {
  const key = [...creativeIds].sort().join(",");
  return queryOptions({
    queryKey: ["artwork-by-creative", key],
    queryFn: async (): Promise<Record<string, PostArtwork>> => {
      if (creativeIds.length === 0) return {};
      const supabase = createClient();
      const { data, error } = await supabase
        .from("creative_versions")
        .select(
          "creative_id, version_no, asset:assets(filename, storage_key, mime_type, original_removed_at), slides:creative_version_slides(position, asset:assets(filename, storage_key, mime_type, original_removed_at))",
        )
        .in("creative_id", creativeIds)
        .order("version_no", { ascending: false });
      if (error) throw error;

      type File = { filename: string; storage_key: string; mime_type: string; original_removed_at: string | null };
      type Row = {
        creative_id: string;
        version_no: number;
        asset: File | null;
        slides: { position: number; asset: File | null }[];
      };
      const result: Record<string, PostArtwork> = {};
      const latest = new Map<string, number>();
      for (const row of data as unknown as Row[]) {
        const files = row.slides?.length
          ? [...row.slides].sort((a, b) => a.position - b.position).flatMap((s) => (s.asset ? [s.asset] : []))
          : row.asset
            ? [row.asset]
            : [];
        latest.set(row.creative_id, latest.get(row.creative_id) ?? row.version_no);
        if (!files.length) continue;
        const first = { storage_key: files[0].storage_key, mime_type: files[0].mime_type, original_removed_at: files[0].original_removed_at };
        if (latest.get(row.creative_id) === row.version_no) {
          result[row.creative_id] = { versionNo: row.version_no, names: files.map((f) => f.filename), first, versions: [] };
        }
        result[row.creative_id]?.versions.push({ versionNo: row.version_no, first });
      }
      return result;
    },
    enabled: creativeIds.length > 0,
  });
}

export function useArtworkByCreative(creativeIds: string[]) {
  return useQuery({ ...artworkByCreativeQuery(creativeIds), placeholderData: keepPreviousData });
}

// A post's artwork as one of its versions has it.
export const atVersion = (art: PostArtwork | undefined, version: number | null | undefined) => {
  const at = version == null ? undefined : art?.versions.find((v) => v.versionNo === version);
  return art && at ? { ...art, versionNo: at.versionNo, first: at.first } : art;
};
