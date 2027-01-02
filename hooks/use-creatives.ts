"use client";

import { queryOptions, useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchCreatives } from "@/lib/page-data";
import type { FormatSizes } from "@/lib/formats";

export interface CreativeListRow {
  id: string;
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
  // The first of team_user_ids, kept by the database (phase87).
  lead_user_id: string | null;
  // Everyone on the post, in the order picked (phase87).
  team_user_ids: string[];
  concept: string | null;
  reference_url: string | null;
  // Every reference link, in order (phase58); reference_url is no longer written.
  reference_urls: string[];
  slide_count: number | null; // carousels only (phase31)
  // A size for each format, where not its default (phase139).
  sizes: FormatSizes;
  // Text on Image, one entry per slide (phase57: on the post, not versions).
  slide_text: string[];
  // A video's words on its thumbnail (phase118), a table column too (direct
  // instruction, 9 Dec 2026: every field in the window is in the table).
  thumbnail_text: string | null;
  // A video post's VO script (phase88).
  voiceover: string | null;
  approach_notes: string[] | null;
  scheduled_at: string | null;
  formats: string[]; // every format, main first (phase29)
  destination: string | null;
  added_on: string;
  due_on: string | null;
  // An Other Content post's Planned Date: when it goes live (phase140).
  publish_on: string | null;
  published_at: string | null;
  // When its artwork was removed after going live (phase60).
  artwork_removed_at: string | null;
  cx: Record<string, string | number | boolean | string[] | null>;
  // A Meta ad's numbers of captions and headlines (phase224).
  caption_count: number;
  headline_count: number;
  archived_at: string | null;
  lead: { name: string } | null;
  team: { id: string; name: string }[];
}

export function creativesQuery(projectId: string) {
  return queryOptions({
    queryKey: ["creatives", projectId],
    queryFn: () => fetchCreatives(createClient(), projectId),
    enabled: !!projectId,
  });
}

export function useCreatives(projectId: string) {
  return useQuery(creativesQuery(projectId));
}
