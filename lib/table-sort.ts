import { statusOptions, type StatusLike } from "./project-statuses.ts";

// A project table's sort (direct instruction, 15 Dec 2026): its date (the
// default: Planned Date, or Due Date for Other Content), its post's name,
// or its status, either way round. Saved with a view, in its filters; by
// date the table keeps its weeks, by name or status it's one list.

export type SortKey = "date" | "name" | "status";
export interface TableSort {
  key: SortKey;
  dir: "asc" | "desc";
}

export const DEFAULT_SORT: TableSort = { key: "date", dir: "asc" };

export function sameSort(a: TableSort, b: TableSort): boolean {
  return a.key === b.key && a.dir === b.dir;
}

// A saved view's sort, else the default; anything unknown is the default.
export function sortOf(saved: unknown): TableSort {
  const s = saved as Partial<TableSort> | null | undefined;
  const key = s?.key === "name" || s?.key === "status" || s?.key === "date" ? s.key : "date";
  const dir = s?.dir === "desc" ? "desc" : "asc";
  return { key, dir };
}

// What each way round is called, short for the Sort menu's two small
// choices, and in full for their names.
export function directionLabels(key: SortKey): [string, string] {
  if (key === "name") return ["A–Z", "Z–A"];
  if (key === "status") return ["Concept", "Live"];
  return ["Earliest", "Latest"];
}
export function directionNames(key: SortKey): [string, string] {
  if (key === "name") return ["A to Z", "Z to A"];
  if (key === "status") return ["Concept first", "Live first"];
  return ["Earliest first", "Latest first"];
}

interface Sortable {
  name: string;
  stage: number;
  status_id: string | null;
}

// Posts in order. Ties keep the date order they arrive in (Array.sort is
// stable), so posts with the same name or status run by date.
export function sortPosts<T extends { c: Sortable }>(items: T[], sort: TableSort, statuses: StatusLike[] | undefined): T[] {
  if (sort.key === "date") return sort.dir === "asc" ? items : [...items].reverse();
  const flip = sort.dir === "asc" ? 1 : -1;
  if (sort.key === "name") {
    return [...items].sort((a, b) => flip * a.c.name.localeCompare(b.c.name, undefined, { numeric: true, sensitivity: "base" }));
  }
  // Status: by stage, then the stage's own statuses in order (2a before
  // 2b), a post with no status first in its stage, as the Board lists them.
  const rank = (c: Sortable) => {
    const i = statusOptions(statuses, c.stage).findIndex((o) => o.id === c.status_id);
    return c.stage * 1000 + (i + 1);
  };
  return [...items].sort((a, b) => flip * (rank(a.c) - rank(b.c)));
}
