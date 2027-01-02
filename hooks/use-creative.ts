"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { CREATIVE_SELECT } from "@/lib/creative-queries";
import type { FormatSizes } from "@/lib/formats";

export interface CreativeRow {
  id: string;
  agency_id: string;
  project_id: string;
  name: string;
  format: string | null;
  stage: number;
  exception: "changes_requested" | "rejected" | null;
  // Its status within its stage (phase123, phase151).
  status_id: string | null;
  // Its language (phase187), none until picked.
  language: string | null;
  // Its collection, one of its client's (phase262), if any.
  collection: { id: string; name: string } | null;
  lead_user_id: string | null;
  // Everyone on the post, in the order picked (phase87).
  team_user_ids: string[];
  scheduled_at: string | null;
  formats: string[]; // every format, main first (phase29)
  destination: string | null;
  due_on: string | null;
  // An Other Content post's Planned Date: when it goes live (phase140).
  publish_on: string | null;
  concept: string | null;
  reference_url: string | null;
  // Every reference link, in order (phase58); reference_url is no longer written.
  reference_urls: string[];
  slide_count: number | null; // carousels only (phase31)
  // A size for each format, where not its default (phase139).
  sizes: FormatSizes;
  // Text on Image, one entry per slide (phase57: on the post, not versions).
  slide_text: string[];
  // The words on a video's thumbnail (phase118).
  thumbnail_text?: string | null;
  // A video post's VO script (phase88).
  voiceover: string | null;
  approach_notes: string[] | null;
  // When its artwork was removed after going live (phase60).
  artwork_removed_at: string | null;
  // The table's own fields (Funnel, Notes for Designer, custom columns).
  cx: Record<string, string | number | boolean | string[] | null> | null;
  // A Meta ad's numbers of captions and headlines (phase224).
  caption_count: number;
  headline_count: number;
  // When it last changed, and who by (phase82): a save checks it still
  // matches what was opened, so nobody's changes are silently undone.
  updated_at: string;
  updated_by: string | null;
  projects: {
    id: string;
    name: string;
    delivery: "scheduled" | "continuous";
    // Its Project type's name, for the type's workflow (phase228).
    type: string | null;
    client_id: string;
    clients: { name: string } | null;
  } | null;
}

// The query itself, for usePrefetchPost to warm ahead of a click.
export function creativeQuery(creativeId: string) {
  return queryOptions({
    queryKey: ["creative", creativeId],
    queryFn: async (): Promise<CreativeRow> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("creatives")
        .select(CREATIVE_SELECT)
        .eq("id", creativeId)
        .single();

      if (error) throw error;
      return data as unknown as CreativeRow;
    },
    enabled: !!creativeId,
    // No such post for this person (PostgREST's no-row answer: deleted,
    // or an Idea a client can't see) won't change on a retry, so the page
    // says so straight away rather than after three.
    retry: (count, error) => (error as { code?: string })?.code !== "PGRST116" && count < 3,
  });
}

export function useCreative(creativeId: string) {
  return useQuery(creativeQuery(creativeId));
}
