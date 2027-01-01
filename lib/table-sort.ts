import { statusOptions, type StatusLike } from "./project-statuses.ts";

// A project table's sort (direct instruction, 15 Dec 2026): its date (the
// default: Planned Date, or Due Date for Other Content), its post's name,
// its status, or when its Internal or Client Feedback was left (direct
// instruction, 1 Jan 2027), either way round. Saved with a view, in its
// filters; by date the table keeps its weeks, by the rest it's one list.

export type SortKey = "date" | "name" | "status" | "internalFeedback" | "clientFeedback";
const KEYS: SortKey[] = ["date", "name", "status", "internalFeedback", "clientFeedback"];
const byFeedback = (key: SortKey) => key === "internalFeedback" || key === "clientFeedback";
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
  const key = KEYS.find((k) => k === s?.key) ?? "date";
  const dir = s?.dir === "desc" ? "desc" : "asc";
  return { key, dir };
}

// Which way a sort starts: feedback with the newest, the rest from the top.
export function firstWay(key: SortKey): TableSort["dir"] {
  return byFeedback(key) ? "desc" : "asc";
}
// A heading pressed: its own sort, or the other way round if it's that
// already.
export function pressed(sort: TableSort, key: SortKey): TableSort {
  return { key, dir: sort.key === key ? (sort.dir === "asc" ? "desc" : "asc") : firstWay(key) };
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
  id?: string;
  name: string;
  stage: number;
  status_id: string | null;
}

// Posts in order. Ties keep the date order they arrive in (Array.sort is
// stable), so posts with the same name or status run by date. By feedback,
// the date each cell shows, its latest open comment's; posts with none open
// come last either way round.
export function sortPosts<T extends { c: Sortable }>(
  items: T[],
  sort: TableSort,
  statuses: StatusLike[] | undefined,
  feedback?: Partial<Record<SortKey, Record<string, { latest: { createdAt: string } | null }>>>,
): T[] {
  if (sort.key === "date") return sort.dir === "asc" ? items : [...items].reverse();
  const flip = sort.dir === "asc" ? 1 : -1;
  if (byFeedback(sort.key)) {
    const said = (c: Sortable) => Date.parse(feedback?.[sort.key]?.[c.id ?? ""]?.latest?.createdAt ?? "") || null;
    return [...items].sort((a, b) => {
      const [x, y] = [said(a.c), said(b.c)];
      return x && y ? flip * (x - y) : x ? -1 : y ? 1 : 0;
    });
  }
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
