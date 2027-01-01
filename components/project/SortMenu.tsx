"use client";

import { FiltersMenu } from "./FiltersMenu";
import { DEFAULT_SORT, directionLabels, directionNames, firstWay, type SortKey, type TableSort } from "@/lib/table-sort";

// A project table's Sort, beside Filters (direct instruction, 15 Dec 2026):
// its date (the default, earliest first), its post's name, its status, or
// when its feedback was left (direct instruction, 1 Jan 2027).
export function SortMenu({
  sort,
  onChange,
  dateLabel,
  nameLabel = "Post Name",
  feedback,
}: {
  sort: TableSort;
  onChange: (s: TableSort) => void;
  // As the table's own columns are called (Other Content's Due Date and
  // Asset Name).
  dateLabel: string;
  nameLabel?: string;
  // The feedback columns this person has, as the project names them.
  feedback: { key: string; label: string }[];
}) {
  const row = (key: SortKey, label: string) => ({ key, label, short: directionLabels(key), names: directionNames(key), first: firstWay(key) });
  const said = (["internalFeedback", "clientFeedback"] as const).flatMap((key) => feedback.filter((c) => c.key === key).map((c) => row(key, c.label)));
  return <SortBy sort={sort} usual={DEFAULT_SORT} onChange={onChange} rows={[row("date", dateLabel), row("name", nameLabel), row("status", "Status"), ...said]} />;
}

interface Order<K extends string> {
  key: K;
  dir: "asc" | "desc";
}

// The button and its menu, for any list (the Dashboard's Client Feedback
// too, direct instruction, 27 Dec 2026). Each row's two ways round sit side
// by side at its right, on hover, and always on the row in use with its way
// round picked. A dot while it isn't the usual one.
export function SortBy<K extends string>({
  sort,
  usual,
  onChange,
  rows,
}: {
  sort: Order<K>;
  usual: Order<K>;
  onChange: (s: Order<K>) => void;
  // Each way round's few letters, and its name in full; which it starts on
  // (ascending, unless said).
  rows: { key: K; label: string; short: [string, string]; names: [string, string]; first?: "asc" | "desc" }[];
}) {
  return (
    <FiltersMenu
      label="Sort"
      className="sortmenubtn"
      active={sort.key !== usual.key || sort.dir !== usual.dir}
      icon={
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" />
        </svg>
      }
    >
      <div className="sortpop" role="group" aria-label="Sort by">
        {rows.map((r) => {
          const on = sort.key === r.key;
          return (
            <div key={r.key} className={`sortpop-row${on ? " on" : ""}`}>
              <button
                type="button"
                className="sortpop-opt"
                aria-pressed={on}
                onClick={() => onChange({ key: r.key, dir: on ? sort.dir : (r.first ?? "asc") })}
              >
                {r.label}
              </button>
              <span className="sortpop-dir">
                {(["asc", "desc"] as const).map((dir, i) => (
                  <button
                    key={dir}
                    type="button"
                    aria-pressed={on && sort.dir === dir}
                    aria-label={`${r.label}, ${r.names[i]}`}
                    title={r.names[i]}
                    onClick={() => onChange({ key: r.key, dir })}
                  >
                    {r.short[i]}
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
