"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import type { ColumnSpec } from "@/components/project/AddColumnForm";

// A new project's columns (phase96, direct instruction), as set in the New
// Project window's Columns step: its own columns made (keyed "new:<n>"
// there, `cx:<id>` once saved), then the Main Table's order, hidden
// columns and renamed built-in columns saved on the project. Through
// set_up_new_project_columns (phase225, decided directly 17 Dec 2026), so
// whoever made the project can, whatever their role: adding columns
// directly is the admins' (custom_columns_insert), which refused a User's.
export function useSetProjectColumns() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      projectId,
      order,
      hidden,
      labels,
      added,
      builtInLabels,
    }: {
      projectId: string;
      order: string[];
      hidden: string[];
      labels: Record<string, string>;
      added: Record<string, ColumnSpec>;
      // Each built-in column's own name, to keep only real renames.
      builtInLabels: Record<string, string>;
    }) => {
      const columns = Object.fromEntries(
        order
          .filter((key) => added[key])
          .map((key) => [key, { label: labels[key] ?? added[key].label, type: added[key].type, options: added[key].options ?? null }]),
      );
      const columnLabels = Object.fromEntries(
        Object.entries(labels).filter(([k, v]) => builtInLabels[k] !== undefined && v !== builtInLabels[k]),
      );
      const { error } = await createClient().rpc("set_up_new_project_columns", {
        p_project_id: projectId,
        p_columns: columns,
        p_order: order,
        p_hidden: hidden,
        p_labels: columnLabels,
      });
      if (error) throw error;
    },
    onSuccess: (_d, { projectId }) => {
      void queryClient.invalidateQueries({ queryKey: ["project", projectId] });
      void queryClient.invalidateQueries({ queryKey: ["custom-columns", projectId] });
    },
  });
}
