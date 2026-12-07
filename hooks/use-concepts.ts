"use client";

import { visualParagraphs } from "@/lib/concept-paragraphs";
import { useMutation, useMutationState, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { QueryClient } from "@tanstack/react-query";
import { signedInUser } from "@/lib/supabase/signed-in-user";
import { useCreateCreative } from "@/hooks/use-create-creative";
import { assertCanUpload } from "@/lib/upload-guard";
import { friendlyUploadError } from "@/lib/upload-limits";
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
  // phase179: an idea, OK'd, dismissed, or written in full (Hold became
  // Save for Later, phase182).
  state: "idea" | "ok" | "dismissed" | "written";
  // phase182: its planner, and whose folder it's saved in.
  project_id: string | null;
  saved_by: string | null;
  saved_at: string | null;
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
  // Something to build on (phase193): the uploads, and Frank's note of
  // what they and the client's Knowledge files show.
  reference_note: string | null;
  reference_asset_ids: string[];
  concepts: ConceptRow[];
}

const CONCEPT_COLUMNS =
  "id, request_id, position, slot_date, slot_time, platform, format, title, visual_concept, text_on_image, copy_options, approach_notes, chain, critic, rating, tags, note, creative_id, created_at, picked_toi, picked_copy, original, edited_at, regenerated_from, added_at, state, decided_by, edited_by, added_by, project_id, saved_by, saved_at";

export function useConceptRequests(projectId: string | null | undefined) {
  return useQuery({
    queryKey: ["concept-requests", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<ConceptRequestRow[]> => {
      const supabase = createClient();
      const { data: requests, error } = await supabase
        .from("concept_requests")
        .select("id, project_id, month, on_date, quantity, platforms, idea, dates, created_by, created_at, hidden_at, reference_note, reference_asset_ids")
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
            ...((concepts ?? []) as ConceptRow[]).flatMap((c) => [c.decided_by, c.edited_by, c.added_by, c.saved_by]),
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
  // Uploaded to build on (phase193), in order.
  referenceAssetIds: string[];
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
      return data as { requestId: string; count: number; skipped: string[] };
    },
    onSuccess: async () => {
      await refreshIdeas(queryClient, projectId);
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
      change: Partial<Pick<ConceptRow, "rating" | "tags" | "note" | "picked_toi" | "picked_copy" | "state">> & {
        fields?: ConceptFields;
        // Save for Later into my folder, or take it out (phase182).
        save?: boolean;
      };
    }) => {
      const { concept, change } = input;
      const { fields, save, ...rest } = change;
      const supabase = createClient();
      const { data: auth } = await signedInUser(supabase);
      const me = auth.user?.id ?? null;
      const update: Record<string, unknown> = { ...rest, updated_at: new Date().toISOString() };
      // Who decided (phase180): an OK, Hold or Dismiss, a rating, tags or
      // note. Picking an option isn't a decision on the concept.
      if ("state" in rest || "rating" in rest || "tags" in rest || "note" in rest) update.decided_by = me;
      if (save !== undefined) Object.assign(update, save ? { saved_by: me, saved_at: new Date().toISOString() } : { saved_by: null, saved_at: null });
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
    onSuccess: () => refreshIdeas(queryClient, projectId),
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
    onSettled: () => refreshIdeas(queryClient, projectId),
  });
}

// Marks a concept as in the planner, once its post is made.
async function markConceptAdded(conceptId: string, creativeId: string) {
  const supabase = createClient();
  const { data: auth } = await signedInUser(supabase);
  const { data, error } = await supabase
    .from("concepts")
    // Out of any folder: it's a concept in the Table now (phase182).
    .update({
      creative_id: creativeId,
      added_at: new Date().toISOString(),
      added_by: auth.user?.id ?? null,
      saved_by: null,
      saved_at: null,
      updated_at: new Date().toISOString(),
    })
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
            // The visual concept in its paragraphs, a slide to each (7 Dec 2026).
            concept: [visualParagraphs(c.visual_concept).join("\n\n") || null, caption ? `${copyLabel}: ${caption}` : null, c.approach_notes ? `Approach: ${c.approach_notes}` : null]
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
    onSettled: () => refreshIdeas(queryClient, projectId),
  });
}

async function post<T>(path: string, body: unknown, fallback: string): Promise<T> {
  const res = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? fallback);
  return data as T;
}

// Write Up (phase179): the ticked (OK'd) ideas written in full, with the
// critic.
export function useWriteUpIdeas(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["concept-write", projectId],
    mutationFn: (conceptIds: string[]) => post<{ written: number }>("/api/ai/concepts/write", { conceptIds }, "Couldn't write them up"),
    onSettled: () => refreshIdeas(queryClient, projectId),
  });
}

// The ideas being written up now, from any Write Up on the page (a card's
// own or Write Up Ticked; reported directly, 5 Dec 2026: one could be sent
// again while the other was still writing it).
export function useWritingIdeas(projectId: string | null | undefined): Set<string> {
  const pending = useMutationState({
    filters: { mutationKey: ["concept-write", projectId], status: "pending" },
    select: (m) => (m.state.variables as string[] | undefined) ?? [],
  });
  return new Set(pending.flat());
}

// More Ideas (phase179): one new idea for each dismissed one.
export function useMoreIdeas(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => post<{ added: number }>("/api/ai/concepts/more", { requestId }, "Couldn't suggest more ideas"),
    onSettled: () => refreshIdeas(queryClient, projectId),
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
    onSuccess: () => refreshIdeas(queryClient, projectId),
  });
}

// Delete a set for good (phase181): Owners and Admins. Its ideas and
// concepts go with it; posts already in the planner stay. A refused delete
// (anyone else) says so rather than looking done.
export function useDeleteConceptSet(projectId: string | null | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    // Through the server (phase193), so its uploads go with it; the delete
    // itself is still the caller's, Owners' and Admins' by the database.
    mutationFn: (requestId: string) => post<{ deleted: boolean }>("/api/concepts/files", { deleteRequestId: requestId }, "Couldn't delete it"),
    onSuccess: () => refreshIdeas(queryClient, projectId),
  });
}

// The sets and the folders both show ideas, so both refresh together.
function refreshIdeas(queryClient: QueryClient, projectId: string | null | undefined) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ["concept-requests", projectId], refetchType: "all" }),
    queryClient.invalidateQueries({ queryKey: ["saved-ideas", projectId], refetchType: "all" }),
  ]);
}

// A planner's saved ideas (phase182): every folder, everyone's, not yet in
// the Table, whatever became of their sets.
export function useSavedIdeas(projectId: string | null | undefined) {
  return useQuery({
    queryKey: ["saved-ideas", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<ConceptRow[]> => {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("concepts")
        .select(CONCEPT_COLUMNS)
        .eq("project_id", projectId!)
        .not("saved_at", "is", null)
        .is("replaced_at", null)
        .is("creative_id", null)
        .order("saved_at", { ascending: false });
      if (error) throw error;
      const rows = (data ?? []) as Omit<ConceptRow, "names">[];
      const people = [...new Set(rows.flatMap((c) => [c.saved_by, c.decided_by, c.edited_by]).filter((x): x is string => !!x))];
      const { data: users } = people.length ? await supabase.from("users").select("id, name").in("id", people) : { data: [] };
      const names: Record<string, string> = Object.fromEntries((users ?? []).map((u) => [u.id as string, (u.name as string) || "Someone"]));
      return rows.map((c) => ({ ...c, names }));
    },
  });
}

// Something to build on (phase193, decided directly): up to 5 images or
// PDFs for a request, 8MB each, the types Frank reads. Uploaded before
// asking (the request is made once Frank has planned), each as an asset in
// the workspace's concept-references folder, the storage limit applying.
export const REFERENCE_FILE_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"];
export const REFERENCE_FILE_MAX_BYTES = 8 * 1024 * 1024;
export const REFERENCE_FILES_MAX = 5;

export function referenceFileProblem(file: File): string | null {
  if (!REFERENCE_FILE_TYPES.includes(file.type)) return `${file.name}: files to build on can be images (JPG, PNG, GIF, WebP) or PDFs.`;
  if (file.size > REFERENCE_FILE_MAX_BYTES) return `${file.name} is over 8MB.`;
  return null;
}

export interface ReferenceUpload {
  id: string;
  filename: string;
  mimeType: string;
}

export async function uploadConceptReferences(agencyId: string, files: File[]): Promise<ReferenceUpload[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await signedInUser(supabase);
  if (!user) throw new Error("Not signed in");
  for (const file of files) {
    const problem = referenceFileProblem(file);
    if (problem) throw new Error(problem);
  }
  await assertCanUpload(agencyId, files.reduce((n, f) => n + f.size, 0));
  const saved: ReferenceUpload[] = [];
  for (const file of files) {
    const safeName = (file.name || "file").replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${agencyId}/concept-references/${crypto.randomUUID()}-${safeName}`;
    const { error: uploadError } = await supabase.storage.from("assets").upload(path, file, { contentType: file.type });
    if (uploadError) throw new Error(friendlyUploadError(uploadError.message));
    const { data: asset, error: assetError } = await supabase
      .from("assets")
      .insert({ agency_id: agencyId, storage_key: path, filename: file.name || "File", mime_type: file.type, bytes: file.size, created_by: user.id })
      .select("id")
      .single();
    if (assetError || !asset) {
      await supabase.storage.from("assets").remove([path]);
      throw assetError ?? new Error("Couldn't keep the file");
    }
    saved.push({ id: asset.id as string, filename: file.name || "File", mimeType: file.type });
  }
  return saved;
}

// Uploads for a request that never happened (the window cancelled):
// cleared on the server, best effort.
export function discardConceptReferences(ids: string[]) {
  if (!ids.length) return;
  void fetch("/api/concepts/files", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ discardAssetIds: ids }) }).catch(() => {});
}

// A request's uploads, with links to show them for an hour.
export function useConceptReferenceFiles(assetIds: string[] | null) {
  return useQuery({
    queryKey: ["concept-reference-files", assetIds],
    enabled: !!assetIds?.length,
    queryFn: async () => {
      const supabase = createClient();
      const { data: assets, error } = await supabase.from("assets").select("id, storage_key, filename, mime_type").in("id", assetIds!);
      if (error) throw error;
      const keys = (assets ?? []).map((a) => a.storage_key as string);
      const { data: signed } = keys.length ? await supabase.storage.from("assets").createSignedUrls(keys, 3600) : { data: [] };
      return assetIds!
        .map((id) => (assets ?? []).find((a) => a.id === id))
        .filter((a): a is NonNullable<typeof a> => !!a)
        .map((a) => ({
          id: a.id as string,
          filename: a.filename as string,
          mimeType: a.mime_type as string,
          url: signed?.find((x) => x.path === a.storage_key && !x.error)?.signedUrl ?? null,
        }));
    },
  });
}
