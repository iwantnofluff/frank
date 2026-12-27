"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";
import { fetchStarredClients } from "@/lib/page-data";

// Clients starred (phase251), the person's own, for the rail and the
// Dashboard's Favourites; on a fresh load already there from the server
// (the app's layout), as starred projects are.
export const starredClientsQuery = () =>
  queryOptions({ queryKey: ["starred-clients"], queryFn: () => fetchStarredClients(createClient()) });

export function useStarredClients(enabled = true) {
  return useQuery({ ...starredClientsQuery(), enabled });
}

export function useToggleClientStar() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, starred }: { id: string; starred: boolean }) => {
      const supabase = createClient();
      if (starred) {
        const { error, count } = await supabase.from("starred_clients").delete({ count: "exact" }).eq("client_id", id);
        if (error) throw error;
        if (!count) throw new Error("Couldn't unstar it");
        return;
      }
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user) throw new Error("Sign in to star a client");
      // agency_id comes from the client (trigger), not from here.
      const { error } = await supabase.from("starred_clients").insert({ user_id: user.id, client_id: id });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["starred-clients"], refetchType: "all" }),
  });
}
