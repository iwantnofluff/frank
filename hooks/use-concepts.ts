"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// The concept generator (phase176): a client's requests, newest first, each
// with its concepts; and asking for more (app/api/ai/concepts). The team's
// only (RLS).
export interface ConceptRow {
  id: string;
  request_id: string;
  position: number;
  slot_date: string | null;
  slot_time: string | null;
  platform: string | null;
  format: string | null;
  title: string;
  visual_concept: string | null;
  text_on_image: string[];
  copy_options: string[];
  approach_notes: string | null;
  chain: {
    feature?: string;
    wiifm?: string;
    bucket?: string;
    levers?: string[];
    funnel?: string;
    dateHook?: string | null;
    angle?: string;
    claims?: { claim: string; source: string; proof: { id: string; claim: string; source: string } | null }[];
  };
  critic: { score?: number | null; verdict?: "keep" | "rework" | null; reasoning?: string; notes?: Record<string, string>; flags?: string[] };
  rating: -1 | 1 | null;
  tags: string[];
  note: string | null;
  creative_id: string | null;
  created_at: string;
}

export interface ConceptRequestRow {
  id: string;
  project_id: string | null;
  month: string | null;
  on_date: string | null;
  quantity: number;
  platforms: string[];
  idea: string | null;
  dates: { name: string; date: string; why: string; use: boolean }[];
  created_by: string | null;
  created_at: string;
  concepts: ConceptRow[];
}

const CONCEPT_COLUMNS =
  "id, request_id, position, slot_date, slot_time, platform, format, title, visual_concept, text_on_image, copy_options, approach_notes, chain, critic, rating, tags, note, creative_id, created_at";

export function useConceptRequests(clientId: string | null | undefined) {
  return useQuery({
    queryKey: ["concept-requests", clientId],
    enabled: !!clientId,
    queryFn: async (): Promise<ConceptRequestRow[]> => {
      const supabase = createClient();
      const { data: requests, error } = await supabase
        .from("concept_requests")
        .select("id, project_id, month, on_date, quantity, platforms, idea, dates, created_by, created_at")
        .eq("client_id", clientId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      const ids = (requests ?? []).map((r) => r.id as string);
      const { data: concepts, error: cError } = ids.length
        ? await supabase.from("concepts").select(CONCEPT_COLUMNS).in("request_id", ids).order("position")
        : { data: [] as ConceptRow[], error: null };
      if (cError) throw cError;
      return (requests ?? []).map((r) => ({
        ...(r as Omit<ConceptRequestRow, "concepts">),
        concepts: ((concepts ?? []) as ConceptRow[]).filter((c) => c.request_id === r.id),
      }));
    },
  });
}

export interface GenerateInput {
  clientId: string;
  projectId: string | null;
  month: string | null;
  date: string | null;
  quantity: number;
  platforms: string[];
  idea: string;
}

export function useGenerateConcepts(clientId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: GenerateInput) => {
      const res = await fetch("/api/ai/concepts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't suggest concepts");
      return data as { requestId: string; count: number };
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["concept-requests", clientId], refetchType: "all" });
    },
  });
}
