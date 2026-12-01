"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Deletes one of a project's own added columns (direct instruction: the
// ones made, never the table's standard columns), for Owners and Admins;
// the database refuses anyone else (custom_columns_delete). Its values on
// the project's posts stay in their cx, no longer shown anywhere.
export function useDeleteCustomColumn(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (columnId: string) => {
      const supabase = createClient();
      const { data, error } = await supabase.from("custom_columns").delete().eq("id", columnId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only Owners and Admins can delete a column");
    },
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["custom-columns", projectId],
      }),
  });
}
