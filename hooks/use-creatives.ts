"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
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

export function useCreatives(projectId: string) {
  return useQuery({
    queryKey: ["creatives", projectId],
    queryFn: async (): Promise<CreativeListRow[]> => {
      const supabase = createClient();

      // Plain select plus a second query for lead names, merged client-side
      // — same reasoning as hooks/use-comments.ts's author resolution:
      // lead_user_id is nullable, and this avoids depending on an embedded
      // join's row-dropping behaviour for that case.
      // Fetches archived creatives too, filtered client-side by the page —
      // same shape as use-projects.ts, so a project's own Active/Archived
      // toggle can offer them back rather than deleting being a one-way
      // door. FeedPreviewGrid/ShareModal (the two other callers) filter
      // archived ones back out themselves, same convention.
      const { data: rows, error } = await supabase
        .from("creatives")
        .select(
          "id, name, format, stage, exception, status_id, language, lead_user_id, team_user_ids, concept, reference_url, reference_urls, slide_count, sizes, slide_text, thumbnail_text, voiceover, approach_notes, scheduled_at, formats, destination, added_on, due_on, publish_on, published_at, artwork_removed_at, cx, caption_count, headline_count, archived_at",
        )
        .eq("project_id", projectId)
        .order("position");

      if (error) throw error;

      const leadIds = [
        ...new Set(rows.flatMap((r) => [r.lead_user_id, ...((r.team_user_ids as string[] | null) ?? [])]).filter((id): id is string => !!id)),
      ];
      let namesById = new Map<string, string>();
      if (leadIds.length > 0) {
        const { data: users, error: usersError } = await supabase
          .from("users")
          .select("id, name")
          .in("id", leadIds);
        if (usersError) throw usersError;
        namesById = new Map(users.map((u) => [u.id, u.name]));
      }

      return rows.map((r) => ({
        ...r,
        lead: r.lead_user_id ? { name: namesById.get(r.lead_user_id) ?? "" } : null,
        team: ((r.team_user_ids as string[] | null) ?? []).map((id) => ({ id, name: namesById.get(id) ?? "" })),
      })) as unknown as CreativeListRow[];
    },
    enabled: !!projectId,
  });
}
