"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { signedInUser } from "@/lib/supabase/signed-in-user";
import { fetchPutOff, fetchTeammates } from "@/lib/page-data";
import { tomorrow, type Todo } from "@/lib/todo";

// What the Dashboard's To Do needs beyond its posts: who has which role
// type, and what this person has put off until tomorrow (phase253).
export const teammatesQuery = () => queryOptions({ queryKey: ["teammates"], queryFn: () => fetchTeammates(createClient()) });
export const putOffQuery = () => queryOptions({ queryKey: ["todo-put-off"], queryFn: () => fetchPutOff(createClient()) });

export const useTeammates = () => useQuery(teammatesQuery());
export const usePutOff = () => useQuery(putOffQuery());

export function usePutOffUntilTomorrow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Todo) => {
      const supabase = createClient();
      const {
        data: { user },
      } = await signedInUser(supabase);
      if (!user) throw new Error("Sign in to change your list");
      // agency_id comes from the post (trigger), not from here.
      const { data, error } = await supabase
        .from("todo_put_off")
        .upsert({ user_id: user.id, creative_id: t.post.id, kind: t.kind, until: tomorrow(new Date()).toISOString() }, { onConflict: "user_id,creative_id,kind" })
        .select("creative_id");
      if (error) throw error;
      if (!data.length) throw new Error("Couldn't put it off");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["todo-put-off"] }),
  });
}

export function useBringBack() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (t: Todo) => {
      const { error, count } = await createClient().from("todo_put_off").delete({ count: "exact" }).eq("creative_id", t.post.id).eq("kind", t.kind);
      if (error) throw error;
      if (!count) throw new Error("Couldn't bring it back");
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["todo-put-off"] }),
  });
}
