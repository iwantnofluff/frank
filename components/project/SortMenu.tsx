"use client";

import { FiltersMenu } from "./FiltersMenu";
import { DEFAULT_SORT, directionLabels, directionNames, sameSort, type SortKey, type TableSort } from "@/lib/table-sort";

// A project table's Sort, beside Filters (direct instruction, 15 Dec 2026):
// its date (the default, earliest first), its post's name or its status.
// Each row's two ways round sit side by side at its right, on hover, and
// always on the row in use with its way round picked. A dot while it isn't
// the default.
export function SortMenu({
  sort,
  onChange,
  dateLabel,
  nameLabel = "Post Name",
}: {
  sort: TableSort;
  onChange: (s: TableSort) => void;
  // As the table's own columns are called (Other Content's Due Date and
  // Asset Name).
  dateLabel: string;
  nameLabel?: string;
}) {
  const keys: { key: SortKey; label: string }[] = [
    { key: "date", label: dateLabel },
    { key: "name", label: nameLabel },
    { key: "status", label: "Status" },
  ];
  return (
    <FiltersMenu
      label="Sort"
      className="sortmenubtn"
      active={!sameSort(sort, DEFAULT_SORT)}
      icon={
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
        </svg>
      }
    >
      <div className="sortpop" role="group" aria-label="Sort by">
        {keys.map((k) => {
          const on = sort.key === k.key;
          const short = directionLabels(k.key);
          const names = directionNames(k.key);
          return (
            <div key={k.key} className={`sortpop-row${on ? " on" : ""}`}>
              <button
                type="button"
                className="sortpop-opt"
                aria-pressed={on}
                onClick={() => onChange({ key: k.key, dir: on ? sort.dir : "asc" })}
              >
                {k.label}
              </button>
              <span className="sortpop-dir">
                {(["asc", "desc"] as const).map((dir, i) => (
                  <button
                    key={dir}
                    type="button"
                    aria-pressed={on && sort.dir === dir}
                    aria-label={`${k.label}, ${names[i]}`}
                    title={names[i]}
                    onClick={() => onChange({ key: k.key, dir })}
                  >
                    {short[i]}
                  </button>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </FiltersMenu>
  );
}
