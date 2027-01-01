// The arrow beside a heading that sorts its table: up or down while the
// table is in its order, both, lighter, while it isn't (direct instruction,
// 1 Jan 2027: to show it can be sorted by).
export function SortArrow({ dir }: { dir: "asc" | "desc" | null }) {
  return (
    <svg className={dir ? undefined : "unsorted"} viewBox="0 0 24 24" aria-hidden="true" data-dir={dir ?? "none"}>
      <path
        d={dir === "asc" ? "M12 19V5M6 11l6-6 6 6" : dir === "desc" ? "M12 5v14M6 13l6 6 6-6" : "M7.5 19V5M3 9.5L7.5 5 12 9.5M16.5 5v14M12 14.5l4.5 4.5 4.5-4.5"}
      />
    </svg>
  );
}
