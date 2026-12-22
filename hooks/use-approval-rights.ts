"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Approval rights per person, per project (phase232, decided directly 22
// Dec 2026): on for the team unless switched off, off for a client's
// people invited since unless switched on (those invited before keep
// theirs). The database refuses an approval without it; these only show or
// hide the buttons, and the switches in Project Settings → People.

// Mine on a project. Unknown (still loading) counts as no.
export function useICanApprove(projectId: string | null | undefined) {
  return useQuery({
    queryKey: ["i-can-approve", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await createClient().rpc("i_can_approve", { p_project_id: projectId });
      if (error) throw error;
      return data === true;
    },
  });
}

// Everyone's on a project, for its People list (the team's only).
export function useProjectApprovalRights(projectId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["project-approval-rights", projectId],
    enabled: enabled && !!projectId,
    queryFn: async (): Promise<Record<string, boolean>> => {
      const { data, error } = await createClient().rpc("project_approval_rights", { p_project_id: projectId });
      if (error) throw error;
      return Object.fromEntries(((data ?? []) as { user_id: string; can_approve: boolean }[]).map((r) => [r.user_id, r.can_approve]));
    },
  });
}

// An Owner or Admin switching someone. Shown at once, put back if refused.
export function useSetProjectApprover(projectId: string) {
  const queryClient = useQueryClient();
  const key = ["project-approval-rights", projectId];
  return useMutation({
    mutationFn: async ({ userId, canApprove }: { userId: string; canApprove: boolean }) => {
      const { error } = await createClient().rpc("set_project_approver", {
        p_project_id: projectId,
        p_user_id: userId,
        p_can_approve: canApprove,
      });
      if (error) throw error;
    },
    onMutate: async ({ userId, canApprove }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<Record<string, boolean>>(key);
      queryClient.setQueryData(key, { ...(before ?? {}), [userId]: canApprove });
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) queryClient.setQueryData(key, ctx.before);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      // Their own buttons, if it's the person switching.
      void queryClient.invalidateQueries({ queryKey: ["i-can-approve", projectId] });
    },
  });
}
