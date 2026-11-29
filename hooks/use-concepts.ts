"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";
import { useCreateCreative } from "@/hooks/use-create-creative";
import { COPY_FIELD_LABELS, copyFieldsFor } from "@/lib/formats";

// The concept generator (phase176): a Content Planner's requests, newest
// first, each with its concepts; and asking for more (app/api/ai/concepts).
// The team's only (RLS).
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
  // phase178: the options picked, the generated wording once edited, and
  // when it went into the planner.
  picked_toi: number;
  picked_copy: number;
  original: ConceptFields | null;
  edited_at: string | null;
  regenerated_from: string | null;
  added_at: string | null;
  // phase179: an idea, OK'd, held, dismissed, or written in full.
  state: "idea" | "ok" | "held" | "dismissed" | "written";
  // phase180: who last decided on it, who edited it, who added it; and
  // their names, read alongside.
  decided_by: string | null;
  edited_by: string | null;
  added_by: string | null;
  names: Record<string, string>;
}

// What can be edited on a card.
export interface ConceptFields {
  title: string;
  visual_concept: string | null;
  text_on_image: string[];
  copy_options: string[];
  approach_notes: string | null;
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
  created_by_name: string | null;
  created_at: string;
  // Hidden (phase181): folded out of sight, kept.
  hidden_at: string | null;
  concepts: ConceptRow[];
}

const CONCEPT_COLUMNS =
  "id, request_id, position, slot_date, slot_time, platform, format, title, visual_concept, text_on_image, copy_options, approach_notes, chain, critic, rating, tags, note, creative_id, created_at, picked_toi, picked_copy, original, edited_at, regenerated_from, added_at, state, decided_by, edited_by, added_by";

export function useConceptRequests(projectId: string | null | undefined) {
  return useQuery({
    queryKey: ["concept-requests", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<ConceptRequestRow[]> => {
      const supabase = createClient();
      const { data: requests, error } = await supabase
        .from("concept_requests")
        .select("id, project_id, month, on_date, quantity, platforms, idea, dates, created_by, created_at, hidden_at")
        .eq("project_id", projectId!)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) throw error;
      const ids = (requests ?? []).map((r) => r.id as string);
      const { data: concepts, error: cError } = ids.length
        ? // Not one replaced by a regenerated concept (phase178).
          await supabase.from("concepts").select(CONCEPT_COLUMNS).in("request_id", ids).is("replaced_at", null).order("position").order("created_at")
        : { data: [] as ConceptRow[], error: null };
      if (cError) throw cError;
      // Everyone named on them (phase180), in one read.
      const people = [
        ...new Set(
          [
            ...(requests ?? []).map((r) => r.created_by as string | null),
            ...((concepts ?? []) as ConceptRow[]).flatMap((c) => [c.decided_by, c.edited_by, c.added_by]),
          ].filter((x): x is string => !!x),
        ),
      ];
      const { data: users } = people.length ? await supabase.from("users").select("id, name").in("id", people) : { data: [] };
      const names: Record<string, string> = Object.fromEntries((users ?? []).map((u) => [u.id as string, (u.name as string) || "Someone"]));
      return (requests ?? []).map((r) => ({
        ...(r as Omit<ConceptRequestRow, "concepts" | "created_by_name">),
        created_by_name: r.created_by ? (names[r.created_by as string] ?? null) : null,
        concepts: ((concepts ?? []) as Omit<ConceptRow, "names">[]).filter((c) => c.request_id === r.id).map((c) => ({ ...c, names })),
      }));
    },
  });
}

export interface GenerateInput {
  projectId: string;
  month: string | null;
  date: string | null;
  quantity: number;
  platforms: string[];
  idea: string;
}

export function useGenerateConcepts(projectId: string | null | undefined) {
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
      await queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId], refetchType: "all" });
    },
  });
}

// A card's thumbs, tags, note, picked options or edits (phase178). An edit
// keeps the concept as Frank wrote it, the first time (the brief: edits as a
// diff against the generated version). A refused write says so.
export function useUpdateConcept(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      concept: ConceptRow;
      change: Partial<Pick<ConceptRow, "rating" | "tags" | "note" | "picked_toi" | "picked_copy" | "state">> & { fields?: ConceptFields };
    }) => {
      const { concept, change } = input;
      const { fields, ...rest } = change;
      const supabase = createClient();
      const { data: auth } = await signedInUser(supabase);
      const me = auth.user?.id ?? null;
      const update: Record<string, unknown> = { ...rest, updated_at: new Date().toISOString() };
      // Who decided (phase180): an OK, Hold or Dismiss, a rating, tags or
      // note. Picking an option isn't a decision on the concept.
      if ("state" in rest || "rating" in rest || "tags" in rest || "note" in rest) update.decided_by = me;
      if (fields) {
        Object.assign(update, fields, { edited_at: new Date().toISOString(), edited_by: me });
        if (!concept.original) {
          update.original = {
            title: concept.title,
            visual_concept: concept.visual_concept,
            text_on_image: concept.text_on_image,
            copy_options: concept.copy_options,
            approach_notes: concept.approach_notes,
          } satisfies ConceptFields;
        }
      }
      const { data, error } = await supabase.from("concepts").update(update).eq("id", concept.id).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Couldn't save that");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId] }),
  });
}

// Regenerate (app/api/ai/concepts/regenerate): a replacement for one slot,
// written with its rating, tags and note.
export function useRegenerateConcept(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { conceptId: string; feedback?: string }) => {
      const res = await fetch("/api/ai/concepts/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Couldn't regenerate it");
      return data as { id: string };
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId], refetchType: "all" }),
  });
}

// Marks a concept as in the planner, once its post is made.
async function markConceptAdded(conceptId: string, creativeId: string) {
  const supabase = createClient();
  const { data: auth } = await signedInUser(supabase);
  const { data, error } = await supabase
    .from("concepts")
    .update({ creative_id: creativeId, added_at: new Date().toISOString(), added_by: auth.user?.id ?? null, updated_at: new Date().toISOString() })
    .eq("id", conceptId)
    .select("id");
  if (error) throw error;
  if (!data?.length) throw new Error("The post was added, but the concept couldn't be marked as added");
}

// Add Selected to Planner (phase178, the brief): each concept becomes a post
// at Concept in this planner, through the same path as New Post, with its
// day and time, format, the picked Text on Image, and the concept: its
// visual, the picked caption and the approach, so the brief travels with the
// work. The caption goes in the concept, not as copy: a post's first copy
// moves it to Internal Review (phase102), and a concept belongs at Concept,
// for the client to approve.
// One at a time, in order; one that fails stops the rest and says which.
export function useAddConceptsToPlanner(projectId: string, teamUserIds: string[]) {
  const queryClient = useQueryClient();
  const create = useCreateCreative(projectId);
  return useMutation({
    mutationFn: async (concepts: ConceptRow[]) => {
      let added = 0;
      for (const c of concepts) {
        const formats = c.format ? [c.format] : [];
        const copyLabel = COPY_FIELD_LABELS[copyFieldsFor(formats)[0] ?? "caption"] ?? "Caption";
        const caption = c.copy_options[c.picked_copy] ?? c.copy_options[0] ?? "";
        const toi = c.text_on_image[c.picked_toi] ?? c.text_on_image[0] ?? "";
        const when = c.slot_date ? new Date(`${c.slot_date}T${c.slot_time ?? "10:00"}:00`) : null;
        let creativeId: string;
        try {
          creativeId = await create.mutateAsync({
            name: c.title,
            formats,
            teamUserIds,
            concept: [c.visual_concept, caption ? `${copyLabel}: ${caption}` : null, c.approach_notes ? `Approach: ${c.approach_notes}` : null]
              .filter(Boolean)
              .join("\n\n"),
            referenceUrls: [],
            slideCount: null,
            cx: {},
            scheduledAt: when ? when.toISOString() : null,
            destination: null,
            dueOn: null,
            slideText: toi ? [toi] : undefined,
          });
        } catch (e) {
          throw new Error(`${added} added; "${c.title}" couldn't be: ${e instanceof Error ? e.message : "an error"}`);
        }
        await markConceptAdded(c.id, creativeId);
        added++;
      }
      return added;
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId], refetchType: "all" }),
  });
}

async function post<T>(path: string, body: unknown, fallback: string): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? fallback);
  return data as T;
}

// Write Up OK'd (phase179): the OK'd ideas written in full, with the critic.
export function useWriteUpIdeas(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (conceptIds: string[]) => post<{ written: number }>("/api/ai/concepts/write", { conceptIds }, "Couldn't write them up"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId], refetchType: "all" }),
  });
}

// More Ideas (phase179): one new idea for each dismissed one.
export function useMoreIdeas(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => post<{ added: number }>("/api/ai/concepts/more", { requestId }, "Couldn't suggest more ideas"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId], refetchType: "all" }),
  });
}

// Hide or show a set of ideas (phase181): anyone on the team. Kept, and
// still teaching Frank.
export function useHideConceptSet(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { requestId: string; hidden: boolean }) => {
      const supabase = createClient();
      const { data: auth } = await signedInUser(supabase);
      const { data, error } = await supabase
        .from("concept_requests")
        .update(input.hidden ? { hidden_at: new Date().toISOString(), hidden_by: auth.user?.id ?? null } : { hidden_at: null, hidden_by: null })
        .eq("id", input.requestId)
        .select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Couldn't change that");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId] }),
  });
}

// Delete a set for good (phase181): Owners and Admins. Its ideas and
// concepts go with it; posts already in the planner stay. A refused delete
// (anyone else) says so rather than looking done.
export function useDeleteConceptSet(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { data, error } = await createClient().from("concept_requests").delete().eq("id", requestId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only Owners and Admins can delete a set of ideas.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId] }),
  });
}
