"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { LEVER_COLUMNS, type Lever } from "@/lib/levers";

// The concept generator's levers (phase175). The team reads the switched-on
// ones; platform admins manage them all through Frank Admin's routes.
export function useLevers() {
  return useQuery({
    queryKey: ["levers"],
    queryFn: async (): Promise<Lever[]> => {
      const { data, error } = await createClient()
        .from("framework_levers")
        .select(LEVER_COLUMNS)
        .eq("active", true)
        .order("framework")
        .order("position");
      if (error) throw error;
      return (data ?? []) as Lever[];
    },
  });
}

async function call<T>(path: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong");
  return data as T;
}

export function useAdminLevers() {
  return useQuery({
    queryKey: ["admin-levers"],
    queryFn: async () => (await call<{ levers: Lever[] }>("/api/admin/levers", "GET")).levers,
  });
}

export type LeverDraft = Pick<Lever, "framework" | "name" | "definition" | "applications" | "examples">;

export function useSaveLever() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id?: string; lever?: LeverDraft; active?: boolean }) =>
      input.id
        ? call<{ lever: Lever }>(`/api/admin/levers/${input.id}`, "PATCH", input.lever ?? { active: input.active })
        : call<{ lever: Lever }>("/api/admin/levers", "POST", input.lever),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin-levers"] });
    },
  });
}
