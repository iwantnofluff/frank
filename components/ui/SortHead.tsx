"use client";

// A column heading that sorts its list, as the project tables' Planned Date
// does (direct instruction, 29 Dec 2026: every Settings table too): its
// words, and an arrow while the list is in its order.
export interface ColumnSort<K extends string> {
  key: K;
  dir: "asc" | "desc";
}

// The heading pressed: turned round if it's the one in use, else its own
// way round first (a count's, the most first).
export function pressed<K extends string>(sort: ColumnSort<K> | null, key: K, first: "asc" | "desc" = "asc"): ColumnSort<K> {
  if (sort?.key !== key) return { key, dir: first };
  return { key, dir: sort.dir === "asc" ? "desc" : "asc" };
}

export function SortHead<K extends string>({
  k,
  label,
  sort,
  onSort,
  first,
}: {
  k: K;
  label: string;
  sort: ColumnSort<K> | null;
  onSort: (s: ColumnSort<K>) => void;
  first?: "asc" | "desc";
}) {
  const on = sort?.key === k;
  return (
    <button type="button" className={`th-sort${on ? " on" : ""}`} aria-label={`Sort by ${label}`} onClick={() => onSort(pressed(sort, k, first))}>
      {label}
      {on && (
        <svg viewBox="0 0 24 24" aria-hidden="true" data-dir={sort.dir}>
          <path d={sort.dir === "asc" ? "M12 19V5M6 11l6-6 6 6" : "M12 5v14M6 13l6 6 6-6"} />
        </svg>
      )}
    </button>
  );
}
