import { typeColumnFor, type DraftColumn } from "./project-type-columns.ts";

// Where a project's own column shows in a post's window (phase206, decided
// directly 9 Dec 2026): Brief's Details, Concept, Design or Other Fields,
// the end of Production, or Content after Copy. Checks is Frank's.
export const FIELD_SECTIONS = [
  { id: "details", label: "Brief · Details", tab: "brief" },
  { id: "concept", label: "Brief · Concept", tab: "brief" },
  { id: "design", label: "Brief · Design", tab: "brief" },
  { id: "other", label: "Brief · Other Fields", tab: "brief" },
  { id: "production", label: "Production", tab: "production" },
  { id: "content", label: "Content", tab: "upload" },
] as const;

export type FieldSection = (typeof FIELD_SECTIONS)[number]["id"];

export const isFieldSection = (s: unknown): s is FieldSection => FIELD_SECTIONS.some((f) => f.id === s);

export function fieldSectionTab(s: FieldSection): "brief" | "production" | "upload" {
  return FIELD_SECTIONS.find((f) => f.id === s)!.tab;
}

// Where it shows: placed on the project itself; else where its project
// type places it, which reaches every project of the type (decided
// directly); else as before, a type's own in Details, the project's own in
// Other Fields.
export function fieldSectionOf(
  column: { key: string; modal_section?: string | null },
  typeAdded: Record<string, DraftColumn> | undefined,
): FieldSection {
  if (isFieldSection(column.modal_section)) return column.modal_section;
  const fromType = typeColumnFor(column.key, typeAdded);
  if (fromType) return isFieldSection(fromType.section) ? fromType.section : "details";
  return "other";
}
