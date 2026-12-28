"use client";

import { AddColumnForm } from "@/components/project/AddColumnForm";
import { ColumnEditor } from "@/components/project/ColumnEditor";
import { TOGGLABLE_COLUMNS as SCHEDULED_COLUMNS } from "@/components/project/ProjectCalendarTable";
import { TOGGLABLE_COLUMNS as CONTINUOUS_COLUMNS } from "@/components/project/ContinuousCalendarTable";
import { columnTypeLabel, customTypeLabel } from "@/lib/column-types";
import { columnsWithoutField, type ColumnsDraft, type DraftColumn, type TypeColumns } from "@/lib/project-type-columns";
import { useCurrentUser } from "@/hooks/use-current-user";
import { usePeopleNames } from "@/hooks/use-people-names";

type Delivery = "scheduled" | "continuous";

// Frank's own columns for each kind of project.
export function builtInColumns(delivery: Delivery): { columns: { key: string; label: string }[]; keys: string[] } {
  const columns = delivery === "scheduled" ? SCHEDULED_COLUMNS : CONTINUOUS_COLUMNS;
  return { columns: columns.map((c) => ({ key: c.key, label: c.label })), keys: columns.map((c) => c.key) };
}

type Shared = { order: string[]; labels: Record<string, string>; added: Record<string, DraftColumn> };

// The parts both share: the list, renaming, and adding one of its own.
// `otherwise`: what Made by says for one with nobody recorded.
function useShared<T extends Shared>(delivery: Delivery, draft: T, onChange: (next: T) => void, otherwise: string) {
  const { data: me } = useCurrentUser();
  const { data: names, isLoading } = usePeopleNames(Object.values(draft.added).map((c) => c.by));
  const madeBy = (key: string) => {
    const own = draft.added[key];
    if (!own) return "Frank";
    return (own.by && names?.get(own.by)) || (own.by && isLoading ? "" : otherwise);
  };
  const builtInLabels: Record<string, string> = Object.fromEntries(builtInColumns(delivery).columns.map((c) => [c.key, c.label]));
  const columns = draft.order.map((key) => ({
    key,
    label: draft.labels[key] ?? draft.added[key]?.label ?? builtInLabels[key] ?? key,
    typeLabel: draft.added[key] ? customTypeLabel(draft.added[key].type) : columnTypeLabel(key),
  }));
  const rename = (key: string, label: string) => {
    if (draft.added[key]) {
      onChange({ ...draft, added: { ...draft.added, [key]: { ...draft.added[key], label } } });
      return;
    }
    // Back to its own name is no rename.
    const labels = { ...draft.labels, [key]: label };
    if (label === builtInLabels[key]) delete labels[key];
    onChange({ ...draft, labels });
  };
  const addOwn = (column: DraftColumn) => {
    let n = 1;
    while (`new:${n}` in draft.added) n++;
    const key = `new:${n}`;
    onChange({ ...draft, added: { ...draft.added, [key]: me ? { ...column, by: me.id } : column }, order: [...draft.order, key] });
  };
  const withoutOwn = (key: string): T => {
    const added = { ...draft.added };
    delete added[key];
    return { ...draft, order: draft.order.filter((k) => k !== key), added };
  };
  return { builtInLabels, columns, rename, addOwn, withoutOwn, madeBy };
}

// A project type's columns (Workspace Settings → Project Types, decided
// directly 7 Dec 2026): names only, no ticks. Reorder, rename, add its own,
// and take out any, Frank's included, which can be added back.
export function TypeColumnsEditor({ delivery, draft, onChange }: { delivery: Delivery; draft: TypeColumns; onChange: (next: TypeColumns) => void }) {
  const { builtInLabels, columns, rename, addOwn, withoutOwn, madeBy } = useShared(delivery, draft, onChange, "Not recorded");
  // One its posts have no field for isn't offered back.
  const fieldless = columnsWithoutField(draft);
  const back = draft.removed.filter((k) => !fieldless.has(k));
  return (
    <>
      <ColumnEditor
        columns={columns}
        onReorder={(order) => onChange({ ...draft, order })}
        onRename={rename}
        // Its own columns' place in a post's window (phase206), reaching
        // every project of the type.
        sectionOf={(key) => (draft.added[key] ? (draft.added[key].section ?? "details") : null)}
        onSection={(key, section) => onChange({ ...draft, added: { ...draft.added, [key]: { ...draft.added[key], section } } })}
        canRemove={() => true}
        madeBy={madeBy}
        onRemove={(key) =>
          key.startsWith("new:")
            ? onChange(withoutOwn(key))
            : onChange({ ...draft, order: draft.order.filter((k) => k !== key), removed: [...draft.removed, key] })
        }
      />
      {back.length > 0 && (
        <div className="coled-back" role="group" aria-label="Taken out">
          <span>Add back:</span>
          {back.map((key) => (
            <button
              key={key}
              type="button"
              className="chip"
              onClick={() => onChange({ ...draft, order: [...draft.order, key], removed: draft.removed.filter((k) => k !== key) })}
            >
              {draft.labels[key] ?? builtInLabels[key] ?? key}
            </button>
          ))}
        </div>
      )}
      <AddColumnForm onAdd={addOwn} />
    </>
  );
}

// A new project's Columns step (phase96): its type's columns, every one
// ticked to start; untick, reorder, rename, and add the project's own.
export function ColumnsDraftEditor({ delivery, draft, onChange }: { delivery: Delivery; draft: ColumnsDraft; onChange: (next: ColumnsDraft) => void }) {
  const { columns, rename, addOwn, withoutOwn, madeBy } = useShared(delivery, draft, onChange, "Project Type");
  const hidden = new Set(draft.hidden);
  return (
    <>
      <ColumnEditor
        columns={columns}
        hidden={hidden}
        madeBy={madeBy}
        onToggle={(key) => onChange({ ...draft, hidden: hidden.has(key) ? draft.hidden.filter((k) => k !== key) : [...draft.hidden, key] })}
        onReorder={(order) => onChange({ ...draft, order })}
        onRename={rename}
        onRemove={(key) => {
          const next = withoutOwn(key);
          onChange({ ...next, hidden: next.hidden.filter((k) => k !== key) });
        }}
      />
      <AddColumnForm onAdd={addOwn} />
    </>
  );
}
