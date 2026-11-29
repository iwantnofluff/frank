import { isPendingNote } from "./knowledge-sections.ts";

// What the concept generator needs before it writes anything (its brief,
// from the No Fluff discovery doc): each of these Discovery areas with at
// least one entry that isn't a note still reading Pending. A link or file
// counts as written.
export const CONCEPT_REQUIRED_SECTIONS = [
  "about",
  "vision_mission",
  "features",
  "audience",
  "tone",
  "competitors",
  "online_presence",
] as const;

export function conceptGateMissing(entries: { section: string; kind?: string | null; body?: string | null }[]): string[] {
  return CONCEPT_REQUIRED_SECTIONS.filter((key) => !entries.some((e) => e.section === key && !isPendingNote(e)));
}
