"use client";

import { useQuery } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// People's names by id, for a list that only has their ids. Anyone who
// can't be read is left out.
export function usePeopleNames(ids: (string | null | undefined)[]) {
  const wanted = [...new Set(ids.filter((id): id is string => !!id))].sort();
  return useQuery({
    queryKey: ["people-names", wanted],
    enabled: wanted.length > 0,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await createClient().from("users").select("id, name").in("id", wanted);
      if (error) throw error;
      return new Map((data ?? []).filter((u) => u.name).map((u) => [u.id as string, u.name as string]));
    },
  });
}
