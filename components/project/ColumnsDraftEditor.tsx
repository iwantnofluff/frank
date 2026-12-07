"use client";

import { AddColumnForm } from "@/components/project/AddColumnForm";
import { ColumnEditor } from "@/components/project/ColumnEditor";
import { TOGGLABLE_COLUMNS as SCHEDULED_COLUMNS, DEFAULT_HIDDEN_COLUMNS as SCHEDULED_HIDDEN } from "@/components/project/ProjectCalendarTable";
import { TOGGLABLE_COLUMNS as CONTINUOUS_COLUMNS, DEFAULT_HIDDEN_COLUMNS as CONTINUOUS_HIDDEN } from "@/components/project/ContinuousCalendarTable";
import { columnTypeLabel, customTypeLabel } from "@/lib/column-types";
import type { ColumnsDraft } from "@/lib/project-type-columns";

type Delivery = "scheduled" | "continuous";

// Frank's own columns for each kind of project, and those it starts
// without.
export function builtInColumns(delivery: Delivery): { columns: { key: string; label: string }[]; keys: string[]; hidden: string[] } {
  const columns = delivery === "scheduled" ? SCHEDULED_COLUMNS : CONTINUOUS_COLUMNS;
  return {
    columns: columns.map((c) => ({ key: c.key, label: c.label })),
    keys: columns.map((c) => c.key),
    hidden: [...(delivery === "scheduled" ? SCHEDULED_HIDDEN : CONTINUOUS_HIDDEN)],
  };
}

// The Columns step (phase96): reorder, untick, rename, and add the
// project's own, kept as a draft until saved. The New Project window's, and
// a project type's defaults in Workspace Settings (phase196).
export function ColumnsDraftEditor({
  delivery,
  draft,
  onChange,
}: {
  delivery: Delivery;
  draft: ColumnsDraft;
  onChange: (next: ColumnsDraft) => void;
}) {
  const builtInLabels: Record<string, string> = Object.fromEntries(builtInColumns(delivery).columns.map((c) => [c.key, c.label]));
  const hidden = new Set(draft.hidden);
  return (
    <>
      <ColumnEditor
        columns={draft.order.map((key) => ({
          key,
          label: draft.labels[key] ?? draft.added[key]?.label ?? builtInLabels[key] ?? key,
          typeLabel: draft.added[key] ? customTypeLabel(draft.added[key].type) : columnTypeLabel(key),
        }))}
        hidden={hidden}
        onToggle={(key) => onChange({ ...draft, hidden: hidden.has(key) ? draft.hidden.filter((k) => k !== key) : [...draft.hidden, key] })}
        onReorder={(order) => onChange({ ...draft, order })}
        onRename={(key, label) => {
          if (draft.added[key]) {
            onChange({ ...draft, added: { ...draft.added, [key]: { ...draft.added[key], label } } });
            return;
          }
          // Back to its own name is no rename.
          const labels = { ...draft.labels, [key]: label };
          if (label === builtInLabels[key]) delete labels[key];
          onChange({ ...draft, labels });
        }}
        onRemove={(key) => {
          const added = { ...draft.added };
          delete added[key];
          onChange({ ...draft, order: draft.order.filter((k) => k !== key), hidden: draft.hidden.filter((k) => k !== key), added });
        }}
      />
      <AddColumnForm
        onAdd={(column) => {
          let n = 1;
          while (`new:${n}` in draft.added) n++;
          const key = `new:${n}`;
          onChange({ ...draft, added: { ...draft.added, [key]: column }, order: [...draft.order, key] });
        }}
      />
    </>
  );
}
