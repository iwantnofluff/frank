"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";

// Approval rights per person, per project (phase232, decided directly 22
// Dec 2026): on for the team unless switched off, off for a client's
// people invited since unless switched on (those invited before keep
// theirs). The database refuses an approval without it; these only show or
// hide the buttons, and the switches in Project Settings → People.

// Mine on a project. Unknown (still loading) counts as no.
export function iCanApproveQuery(projectId: string | null | undefined) {
  return queryOptions({
    queryKey: ["i-can-approve", projectId],
    enabled: !!projectId,
    queryFn: async (): Promise<boolean> => {
      const { data, error } = await createClient().rpc("i_can_approve", { p_project_id: projectId });
      if (error) throw error;
      return data === true;
    },
  });
}

export function useICanApprove(projectId: string | null | undefined) {
  return useQuery(iCanApproveQuery(projectId));
}

// Where someone's right on a project comes from (phase234): set on this
// project, their client-wide one (a client's people), or the team's on.
export type ApprovalSource = "project" | "client" | "team";
export interface ApprovalRight {
  on: boolean;
  source: ApprovalSource;
}

// Everyone's on a project, for its People list (the team's only).
export function useProjectApprovalRights(projectId: string, enabled: boolean) {
  return useQuery({
    queryKey: ["project-approval-rights", projectId],
    enabled: enabled && !!projectId,
    queryFn: async (): Promise<Record<string, ApprovalRight>> => {
      const { data, error } = await createClient().rpc("project_approval_rights", { p_project_id: projectId });
      if (error) throw error;
      return Object.fromEntries(
        ((data ?? []) as { user_id: string; can_approve: boolean; source: ApprovalSource }[]).map((r) => [
          r.user_id,
          { on: r.can_approve, source: r.source },
        ]),
      );
    },
  });
}

// An Owner or Admin switching someone on a project, or (canApprove null)
// putting it back to their client-wide right or the team's on. Shown at
// once, put back if refused.
export function useSetProjectApprover(projectId: string) {
  const queryClient = useQueryClient();
  const key = ["project-approval-rights", projectId];
  return useMutation({
    mutationFn: async ({ userId, canApprove }: { userId: string; canApprove: boolean | null }) => {
      const { error } =
        canApprove === null
          ? await createClient().rpc("clear_project_approver", { p_project_id: projectId, p_user_id: userId })
          : await createClient().rpc("set_project_approver", {
              p_project_id: projectId,
              p_user_id: userId,
              p_can_approve: canApprove,
            });
      if (error) throw error;
    },
    onMutate: async ({ userId, canApprove }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const before = queryClient.getQueryData<Record<string, ApprovalRight>>(key);
      // A reset's result comes from the server; only a switch is shown early.
      if (canApprove !== null)
        queryClient.setQueryData(key, { ...(before ?? {}), [userId]: { on: canApprove, source: "project" } });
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

// A client person's right on all their client's projects, new ones too
// (phase234), from Client Settings → People. A project's own choice stays.
export function useSetClientApprover(clientId: string) {
  const queryClient = useQueryClient();
  const key = ["project-access", "client", clientId];
  return useMutation({
    mutationFn: async ({ membershipId, canApprove }: { membershipId: string; canApprove: boolean }) => {
      const { error } = await createClient().rpc("set_client_approver", {
        p_membership_id: membershipId,
        p_can_approve: canApprove,
      });
      if (error) throw error;
    },
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: ["project-approval-rights"] });
      void queryClient.invalidateQueries({ queryKey: ["i-can-approve"] });
    },
  });
}
