"use client";

import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { fetchCustomColumns } from "@/lib/page-data";

export interface CustomColumnOption {
  value: string;
  label: string;
  colour?: string;
  // The heading it's listed under (decided directly, 11 Dec 2026: Paid
  // Campaign's Objective, "Subscribe" under Leads and under App promotion).
  group?: string;
}

// An option as it reads once chosen: with its group ("Leads: Subscribe"),
// as one name can sit under two.
export function optionText(o: CustomColumnOption): string {
  return o.group && o.group !== o.label ? `${o.group}: ${o.label}` : o.label;
}

export type CustomColumnType =
  | "text"
  | "long_text"
  | "dropdown"
  // Several of its options ticked at once (decided directly, 11 Dec 2026:
  // Paid Campaign's Principles), kept as a list.
  | "multi_select"
  // Any number of links, kept as a list (direct instruction, 26 Dec 2026).
  | "links"
  | "status"
  | "checkbox"
  | "number"
  | "date";

// What a new column can record, as offered when adding one (phase96,
// decided directly); "status" stays readable for any column already using it.
export const COLUMN_TYPE_OPTIONS: { value: CustomColumnType; label: string }[] = [
  { value: "text", label: "Single Line Text" },
  { value: "long_text", label: "Large Text" },
  { value: "number", label: "Number" },
  { value: "date", label: "Date" },
  { value: "dropdown", label: "Dropdown" },
  { value: "multi_select", label: "Multiple Choice" },
  { value: "checkbox", label: "Checkbox" },
  { value: "links", label: "Links" },
];

// A project field's value: a Multiple Choice's is the options ticked.
export type CxValue = string | number | boolean | string[] | null;

// Whether a field's options are chosen from a list (Dropdown, Multiple
// Choice, Status).
export function hasOptions(type: CustomColumnType): boolean {
  return type === "dropdown" || type === "multi_select" || type === "status";
}

export interface CustomColumnRow {
  id: string;
  key: string;
  label: string;
  type: CustomColumnType;
  options: CustomColumnOption[] | null;
  position: number;
  // Where it shows in a post's window, placed on this project (phase206).
  modal_section: string | null;
  // Who added it, where known (phase257).
  created_by: string | null;
}

export function customColumnsQuery(projectId: string) {
  return queryOptions({
    queryKey: ["custom-columns", projectId],
    queryFn: () => fetchCustomColumns(createClient(), projectId),
    enabled: !!projectId,
  });
}

export function useCustomColumns(projectId: string) {
  return useQuery(customColumnsQuery(projectId));
}

// Where one of the project's columns shows in a post's window (phase206):
// placed on this project, or null to follow its type again. Owners and
// Admins; refused for anyone else.
export function useSetColumnSection(projectId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ columnId, section }: { columnId: string; section: string | null }) => {
      const { data, error } = await createClient().from("custom_columns").update({ modal_section: section }).eq("id", columnId).select("id");
      if (error) throw error;
      if (!data?.length) throw new Error("Only Owners and Admins can move a field.");
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["custom-columns", projectId] }),
  });
}
