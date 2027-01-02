// How Clients and a client's projects are ordered, with the tables' own Sort
// (direct instruction, 2 Jan 2027): by last activity (the newest first, as
// they start), name, or when added, either way round.

export type ListSortKey = "latest" | "name" | "added";
export interface ListSort {
  key: ListSortKey;
  dir: "asc" | "desc";
}

export const LIST_SORT: ListSort = { key: "latest", dir: "desc" };

// Sort's rows, as the tables': each way round, short and in full, and the
// one it starts on.
export const LIST_SORTS: { key: ListSortKey; label: string; short: [string, string]; names: [string, string]; first?: "asc" | "desc" }[] = [
  { key: "latest", label: "Last Activity", short: ["Oldest", "Newest"], names: ["Oldest first", "Newest first"], first: "desc" },
  { key: "name", label: "Name", short: ["A–Z", "Z–A"], names: ["A to Z", "Z to A"] },
  { key: "added", label: "Date Added", short: ["Oldest", "Newest"], names: ["Oldest first", "Newest first"], first: "desc" },
];

// A choice remembered in this browser. Before 1.191.12 it was the order's name
// alone, the way round it started; anything unknown is the usual.
export function listSortOf(saved: unknown): ListSort {
  const old = typeof saved === "string";
  const s = (old ? { key: saved } : saved) as Partial<ListSort> | null | undefined;
  const row = LIST_SORTS.find((r) => r.key === s?.key);
  if (!row) return LIST_SORT;
  return { key: row.key, dir: s?.dir === "asc" || s?.dir === "desc" ? s.dir : (row.first ?? "asc") };
}

// In that order; the same moment runs A to Z.
export function sortList<T extends { name: string; created_at?: string | null }>(items: T[], { key, dir }: ListSort, latest: (item: T) => string): T[] {
  const flip = dir === "asc" ? 1 : -1;
  const byName = (a: T, b: T) => a.name.localeCompare(b.name);
  const at = (item: T) => (key === "added" ? (item.created_at ?? "") : latest(item));
  return [...items].sort((a, b) => (key === "name" ? flip * byName(a, b) : flip * at(a).localeCompare(at(b)) || byName(a, b)));
}
