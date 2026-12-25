"use client";

import { useEffect } from "react";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchMonthHealth, monthKey } from "@/lib/month-health";

const monthHealthQuery = (month: Date) =>
  queryOptions({
    queryKey: ["month-health", monthKey(month)],
    staleTime: 60_000,
    queryFn: () => fetchMonthHealth(createClient(), month),
  });

// The workspace's posts planned in a month, for a project's health: one
// read, shared by every project shown for that month.
export function useMonthHealth(month: Date) {
  return useQuery(monthHealthQuery(month));
}

// Started with the page rather than once its table is drawn, and then the
// months either side, so the score is there on moving to one.
export function useMonthHealthAhead(month: Date, enabled: boolean) {
  const queryClient = useQueryClient();
  const { isSuccess } = useQuery({ ...monthHealthQuery(month), enabled });
  const year = month.getFullYear();
  const index = month.getMonth();
  useEffect(() => {
    if (!enabled || !isSuccess) return;
    for (const by of [-1, 1]) void queryClient.prefetchQuery(monthHealthQuery(new Date(year, index + by, 1)));
  }, [enabled, isSuccess, queryClient, year, index]);
}
