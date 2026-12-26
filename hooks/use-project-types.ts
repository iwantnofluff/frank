"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { TypeColumns } from "@/lib/project-type-columns";

export type Delivery = "scheduled" | "continuous";

export interface ProjectType {
  id: string;
  delivery: Delivery;
  name: string;
  position: number;
  // Its columns as set in Workspace Settings; none saved yet: every one of
  // Frank's (lib/project-type-columns.ts).
  columns: TypeColumns | null;
}

// The workspace's project types (phase196, decided directly 6 Dec 2026), in
// their order under each kind: Workspace Settings → General → Project
// Types, the New Project window's Type, and where a post window places a
// type's own fields. Anyone in the workspace reads them; Owners and Admins
// change them.
export function projectTypesQuery(enabled = true) {
  return queryOptions({
    queryKey: ["project-types"],
    enabled,
    queryFn: async (): Promise<ProjectType[]> => {
      const { data, error } = await createClient()
        .from("project_types")
        .select("id, delivery, name, position, columns")
        .order("position")
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as ProjectType[];
    },
  });
}

export function useProjectTypes(enabled = true) {
  return useQuery(projectTypesQuery(enabled));
}

const DENIED = "Only Owners and Admins can change the project types.";

// Said plainly when a name's already taken under that kind.
function plain(error: { code?: string; message: string }): Error {
  if (error.code === "23505") return new Error("There's already a type with that name.");
  return error as Error;
}

function useTypeMutation<T>(run: (input: T) => Promise<unknown[] | null>, alsoProjects = false) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: T) => {
      const rows = await run(input);
      if (!rows?.length) throw new Error(DENIED);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["project-types"], refetchType: "all" });
      // A rename renames the type on its projects too.
      if (alsoProjects) {
        await queryClient.invalidateQueries({ queryKey: ["project"] });
        await queryClient.invalidateQueries({ queryKey: ["projects"] });
      }
    },
  });
}

export function useAddProjectType(agencyId: string | undefined) {
  return useTypeMutation(async (input: { delivery: Delivery; name: string; position: number }) => {
    const { data, error } = await createClient()
      .from("project_types")
      .insert({ agency_id: agencyId, ...input })
      .select("id");
    if (error) throw plain(error);
    return data;
  });
}

export function useRenameProjectType() {
  return useTypeMutation(async (input: { id: string; name: string }) => {
    const { data, error } = await createClient().from("project_types").update({ name: input.name }).eq("id", input.id).select("id");
    if (error) throw plain(error);
    return data;
  }, true);
}

// Two neighbours trade places.
export function useSwapProjectTypes() {
  return useTypeMutation(async (input: { a: ProjectType; b: ProjectType }) => {
    const supabase = createClient();
    // Their places as they are in the list, so equal positions still swap.
    const [pa, pb] = input.a.position === input.b.position ? [0, 1] : [input.a.position, input.b.position];
    const first = await supabase.from("project_types").update({ position: pb }).eq("id", input.a.id).select("id");
    if (first.error) throw first.error;
    const second = await supabase.from("project_types").update({ position: pa }).eq("id", input.b.id).select("id");
    if (second.error) throw second.error;
    return (first.data?.length ?? 0) + (second.data?.length ?? 0) === 2 ? second.data : [];
  });
}

// Taken off the list for new projects; its projects keep their type and
// columns.
export function useDeleteProjectType() {
  return useTypeMutation(async (id: string) => {
    const { data, error } = await createClient().from("project_types").delete().eq("id", id).select("id");
    if (error) throw error;
    return data;
  });
}

export function useSetProjectTypeColumns() {
  return useTypeMutation(async (input: { id: string; columns: TypeColumns }) => {
    const { data, error } = await createClient().from("project_types").update({ columns: input.columns }).eq("id", input.id).select("id");
    if (error) throw error;
    return data;
  });
}
