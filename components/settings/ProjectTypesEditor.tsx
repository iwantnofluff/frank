"use client";

import { useRef, useState } from "react";
import {
  useAddProjectType,
  useDeleteProjectType,
  useProjectTypes,
  useRenameProjectType,
  useSetProjectTypeColumns,
  useSwapProjectTypes,
  type Delivery,
  type ProjectType,
} from "@/hooks/use-project-types";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Modal } from "@/components/ui/Modal";
import { ColumnsDraftEditor, builtInColumns } from "@/components/project/ColumnsDraftEditor";
import { columnsToStore, typeColumns, type ColumnsDraft } from "@/lib/project-type-columns";
import { errorMessage } from "@/lib/errors";

const KINDS: { delivery: Delivery; label: string; example: string }[] = [
  { delivery: "scheduled", label: "Content Planner", example: "e.g. Influencer" },
  { delivery: "continuous", label: "Project", example: "e.g. Packaging" },
];

// A type's name, editable in place: saved when left or on Enter, put back
// on Escape (as a status's is, StatusListEditor).
function TypeName({ type, onRename }: { type: ProjectType; onRename: (name: string) => void }) {
  const [draft, setDraft] = useState(type.name);
  const [was, setWas] = useState(type.name);
  const cancelled = useRef(false);
  if (type.name !== was) {
    setWas(type.name);
    setDraft(type.name);
  }
  return (
    <input
      className="bin one ps-name"
      aria-label={`Name of ${type.name}`}
      value={draft}
      maxLength={60}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (cancelled.current) {
          cancelled.current = false;
          return;
        }
        const next = draft.trim();
        if (!next) setDraft(type.name);
        else if (next !== type.name) onRename(next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.stopPropagation();
          cancelled.current = true;
          setDraft(type.name);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// What a type's columns come to, in a few words.
function summary(type: ProjectType): string {
  if (!type.columns) return "Frank's standard columns";
  const b = builtInColumns(type.delivery);
  const d = typeColumns(b.keys, b.hidden, type.columns);
  const own = Object.keys(d.added).length;
  const shown = d.order.filter((k) => !d.hidden.includes(k)).length;
  return `${shown} of ${d.order.length} columns shown${own ? `, ${own} of its own` : ""}`;
}

// The workspace's project types under each kind (phase196, decided directly
// 6 Dec 2026): Owners and Admins add, rename, reorder and remove them, and
// set each one's default columns, which a new project of that type starts
// from. The team sees them.
export function ProjectTypesEditor({ agencyId, canManage }: { agencyId: string | undefined; canManage: boolean }) {
  const { data: types, isLoading, isError } = useProjectTypes();
  const add = useAddProjectType(agencyId);
  const rename = useRenameProjectType();
  const swap = useSwapProjectTypes();
  const remove = useDeleteProjectType();
  const [adding, setAdding] = useState<Delivery | null>(null);
  const [draftName, setDraftName] = useState("");
  const [removing, setRemoving] = useState<ProjectType | null>(null);
  const [editing, setEditing] = useState<ProjectType | null>(null);
  const busy = add.isPending || rename.isPending || swap.isPending || remove.isPending;
  const error = add.error ?? rename.error ?? swap.error;

  function addType(delivery: Delivery, list: ProjectType[]) {
    if (!draftName.trim()) return;
    add.mutate({ delivery, name: draftName.trim(), position: (list.at(-1)?.position ?? -1) + 1 }, { onSuccess: () => setAdding(null) });
  }

  return (
    <>
      {isError && <p className="autherr">Couldn&rsquo;t load the project types</p>}
      {error && <p className="autherr">{errorMessage(error, "Couldn't save that")}</p>}
      {!isLoading &&
        types &&
        KINDS.map(({ delivery, label, example }) => {
          const list = types.filter((t) => t.delivery === delivery);
          return (
            <section className="panel" key={delivery} role="group" aria-label={label}>
              <div className="panel-h">
                <b>{label}</b>
              </div>
              <div className="ps-body">
                {list.map((t, i) => (
                  <div className="ps-row ptype-row" key={t.id}>
                    {canManage ? (
                      <TypeName type={t} onRename={(name) => rename.mutate({ id: t.id, name })} />
                    ) : (
                      <span className="ps-label">{t.name}</span>
                    )}
                    <span className="ptype-cols">{summary(t)}</span>
                    {canManage && (
                      <span className="ps-acts">
                        <button type="button" className="btn sm" aria-label={`Columns of ${t.name}`} onClick={() => setEditing(t)}>
                          Columns
                        </button>
                        <button
                          type="button"
                          className="ps-btn"
                          aria-label={`Move ${t.name} up`}
                          disabled={i === 0 || busy}
                          onClick={() => swap.mutate({ a: t, b: list[i - 1] })}
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          className="ps-btn"
                          aria-label={`Move ${t.name} down`}
                          disabled={i === list.length - 1 || busy}
                          onClick={() => swap.mutate({ a: t, b: list[i + 1] })}
                        >
                          ↓
                        </button>
                        {/* The last of a kind stays, so a new project always has one. */}
                        <button
                          type="button"
                          className="pr-link"
                          aria-label={`Remove ${t.name}`}
                          title={list.length === 1 ? `A ${label} needs at least one type` : undefined}
                          disabled={busy || list.length === 1}
                          onClick={() => {
                            remove.reset();
                            setRemoving(t);
                          }}
                        >
                          Remove
                        </button>
                      </span>
                    )}
                  </div>
                ))}
                {canManage &&
                  (adding === delivery ? (
                    <div className="ps-row">
                      <input
                        className="bin one ps-name"
                        autoFocus
                        maxLength={60}
                        aria-label={`New ${label} type`}
                        placeholder={example}
                        value={draftName}
                        onChange={(e) => setDraftName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") {
                            e.stopPropagation();
                            setAdding(null);
                          }
                          if (e.key === "Enter") addType(delivery, list);
                        }}
                      />
                      <span className="ps-acts">
                        <button type="button" className="btn primary sm" disabled={!draftName.trim() || busy} onClick={() => addType(delivery, list)}>
                          {add.isPending ? "Adding…" : "Add"}
                        </button>
                        <button type="button" className="btn sm" onClick={() => setAdding(null)}>
                          Cancel
                        </button>
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="fbtn ps-add"
                      onClick={() => {
                        add.reset();
                        setDraftName("");
                        setAdding(delivery);
                      }}
                    >
                      Add Type
                    </button>
                  ))}
              </div>
            </section>
          );
        })}

      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.name}?`}
          message="new projects can no longer be this type. Projects that already are keep it, and their columns."
          confirmLabel="Remove"
          pendingLabel="Removing…"
          isPending={remove.isPending}
          error={remove.error}
          errorFallback="Couldn't remove it"
          tone="danger"
          onConfirm={() => remove.mutate(removing.id, { onSuccess: () => setRemoving(null) })}
          onClose={() => setRemoving(null)}
        />
      )}
      {editing && <TypeColumnsModal type={editing} onClose={() => setEditing(null)} />}
    </>
  );
}

// A type's default columns, as the New Project window's Columns step
// (ColumnsDraftEditor), saved with Save. Only new projects of the type
// start from them (decided directly, 6 Dec 2026).
function TypeColumnsModal({ type, onClose }: { type: ProjectType; onClose: () => void }) {
  const b = builtInColumns(type.delivery);
  const [draft, setDraft] = useState<ColumnsDraft>(() => typeColumns(b.keys, b.hidden, type.columns));
  const save = useSetProjectTypeColumns();
  const shown = draft.order.filter((k) => !draft.hidden.includes(k)).length;
  return (
    <Modal
      hideCloseButton
      size="lg"
      title={`${type.name} columns`}
      onClose={onClose}
      footer={
        <>
          <span className="grow">
            {shown} of {draft.order.length} columns shown
          </span>
          <button type="button" className="btn" onClick={() => setDraft(typeColumns(b.keys, b.hidden, null))}>
            Use Frank&rsquo;s Standard
          </button>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            disabled={save.isPending}
            onClick={() => save.mutate({ id: type.id, columns: columnsToStore(draft, b.keys, b.hidden) }, { onSuccess: onClose })}
          >
            {save.isPending ? "Saving…" : "Save"}
          </button>
        </>
      }
    >
      <p className="sub" style={{ marginTop: 0 }}>
        A new {type.name} project starts with these columns: drag to reorder, rename any, untick any it doesn&rsquo;t need,
        or add its own. They can still be changed for each project as it&rsquo;s made. Projects already made keep their own.
      </p>
      <ColumnsDraftEditor delivery={type.delivery} draft={draft} onChange={setDraft} />
      {save.error && <p className="autherr">{errorMessage(save.error, "Couldn't save the columns")}</p>}
    </Modal>
  );
}
