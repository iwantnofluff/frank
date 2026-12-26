"use client";

import { useEffect } from "react";
import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchMonthHealth, healthIn, monthKey, type MonthHealth } from "@/lib/month-health";
import type { HealthSeed } from "@/lib/health-seed";

// The workspace's posts planned in a month, for a project's health: one
// read, shared by every project shown for that month.
export const monthHealthQuery = (month: Date) =>
  queryOptions({
    queryKey: ["month-health", monthKey(month)],
    staleTime: 60_000,
    queryFn: () => fetchMonthHealth(createClient(), month),
  });

// Sent with the page, each used once: asked again later, it's read afresh.
const used = new WeakSet<Promise<HealthSeed | null>>();

const projectHealthQuery = (qc: QueryClient, projectId: string, month: Date, sent?: Promise<HealthSeed | null>) =>
  queryOptions({
    queryKey: ["project-health", projectId, monthKey(month)],
    staleTime: 60_000,
    queryFn: async () => {
      if (sent && !used.has(sent)) {
        const seed = await sent;
        used.add(sent);
        if (seed?.month === monthKey(month)) return seed.health;
      }
      return healthIn(await qc.fetchQuery(monthHealthQuery(month)), projectId, month, new Date());
    },
    // The month already read: its score there and then.
    initialData: () => {
      const data = qc.getQueryData<MonthHealth>(monthHealthQuery(month).queryKey);
      return data && healthIn(data, projectId, month, new Date());
    },
    initialDataUpdatedAt: () => qc.getQueryState(monthHealthQuery(month).queryKey)?.dataUpdatedAt,
  });

export function useProjectHealth(projectId: string, month: Date, sent?: Promise<HealthSeed | null>) {
  return useQuery(projectHealthQuery(useQueryClient(), projectId, month, sent));
}

// Started with the page rather than once its header is drawn, and then the
// months either side, so the score is there on moving to one.
export function useProjectHealthAhead(projectId: string, month: Date, enabled: boolean, sent: Promise<HealthSeed | null>) {
  const queryClient = useQueryClient();
  const { isSuccess } = useQuery({ ...projectHealthQuery(queryClient, projectId, month, sent), enabled });
  const year = month.getFullYear();
  const index = month.getMonth();
  useEffect(() => {
    if (!enabled || !isSuccess) return;
    for (const by of [-1, 1]) void queryClient.prefetchQuery(monthHealthQuery(new Date(year, index + by, 1)));
  }, [enabled, isSuccess, queryClient, year, index]);
}
