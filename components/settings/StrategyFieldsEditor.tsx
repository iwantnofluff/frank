"use client";

import { SavedTick, useSavedFlash } from "@/components/ui/SavedTick";
import { useRef, useState } from "react";
import {
  useAddStrategyField,
  useDeleteStrategyField,
  useStrategyFields,
  useSwapStrategyFields,
  useUpdateStrategyField,
  type StrategyField,
} from "@/hooks/use-strategy-fields";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { STRATEGY_FIELDS } from "@/lib/monthly-strategy";
import { errorMessage } from "@/lib/errors";

// A field's name or hint, editable in place: saved when left or on Enter,
// put back on Escape (as a status's name is, StatusListEditor). A hint may
// be emptied; a name may not.
function InPlace({
  value,
  label,
  placeholder,
  maxLength,
  required,
  onSave,
  className,
  invalid = false,
}: {
  invalid?: boolean;
  value: string;
  label: string;
  placeholder?: string;
  maxLength: number;
  required: boolean;
  onSave: (next: string) => void;
  className: string;
}) {
  const [draft, setDraft] = useState(value);
  const [was, setWas] = useState(value);
  const cancelled = useRef(false);
  if (value !== was) {
    setWas(value);
    setDraft(value);
  }
  return (
    <input
      className={`bin one ${className}`}
      aria-label={label}
      aria-invalid={invalid || undefined}
      placeholder={placeholder}
      value={draft}
      maxLength={maxLength}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (cancelled.current) {
          cancelled.current = false;
          return;
        }
        const next = draft.trim();
        if (required && !next) setDraft(value);
        else if (next !== value) onSave(next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          e.stopPropagation();
          cancelled.current = true;
          setDraft(value);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// The workspace's own Strategy fields (phase197, decided directly 7 Dec
// 2026), after the six every month has: Owners and Admins add, rename,
// reorder and remove them, each with an example shown in its empty box.
// The team sees them.
export function StrategyFieldsEditor({ agencyId, canManage }: { agencyId: string | undefined; canManage: boolean }) {
  const { data: fields, isLoading, isError } = useStrategyFields();
  const add = useAddStrategyField(agencyId);
  const update = useUpdateStrategyField();
  const swap = useSwapStrategyFields();
  const remove = useDeleteStrategyField();
  // "Saved" beside a name or example once it's saved, and red where it
  // wasn't.
  const saved = useSavedFlash();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [hint, setHint] = useState("");
  const [removing, setRemoving] = useState<StrategyField | null>(null);
  const busy = add.isPending || update.isPending || swap.isPending || remove.isPending;
  const error = add.error ?? update.error ?? swap.error;
  const list = fields ?? [];

  function addField() {
    if (!name.trim()) return;
    add.mutate(
      { label: name.trim(), hint: hint.trim() || null, position: (list.at(-1)?.position ?? -1) + 1 },
      { onSuccess: () => setAdding(false) },
    );
  }

  return (
    <>
      {isError && <p className="autherr">Couldn&rsquo;t load the Strategy fields</p>}
      {error && <p className="autherr">{errorMessage(error, "Couldn't save that")}</p>}
      <section className="panel" role="group" aria-label="Every month has">
        <div className="panel-h">
          <b>Every month has</b>
        </div>
        <div className="ps-body">
          {STRATEGY_FIELDS.map((f) => (
            <div className="ps-row sfield-row" key={f.key}>
              <span className="ps-label">{f.label}</span>
              <span className="sfield-hint">{f.hint}</span>
            </div>
          ))}
        </div>
      </section>
      {!isLoading && fields && (
        <section className="panel" role="group" aria-label="Your fields">
          <div className="panel-h">
            <b>Your fields</b>
          </div>
          <div className="ps-body">
            {!list.length && <p className="ps-none">None yet: every client&rsquo;s months have the six above.</p>}
            {list.map((f, i) =>
              canManage ? (
                <div className="ps-row sfield-row" key={f.id}>
                  <InPlace
                    className="ps-name"
                    label={`Name of ${f.label}`}
                    value={f.label}
                    maxLength={60}
                    required
                    invalid={update.isError && update.variables?.id === f.id && update.variables.label !== undefined}
                    onSave={(label) => update.mutate({ id: f.id, label }, { onSuccess: () => saved.flash(`${f.id}:label`) })}
                  />
                  <InPlace
                    className="sfield-hint-in"
                    label={`Example for ${f.label}`}
                    placeholder="An example, shown in the empty box"
                    value={f.hint ?? ""}
                    maxLength={200}
                    required={false}
                    invalid={update.isError && update.variables?.id === f.id && update.variables.hint !== undefined}
                    onSave={(next) => update.mutate({ id: f.id, hint: next || null }, { onSuccess: () => saved.flash(`${f.id}:hint`) })}
                  />
                  <SavedTick show={saved.shown === `${f.id}:label` || saved.shown === `${f.id}:hint`} />
                  <span className="ps-acts">
                    <button
                      type="button"
                      className="ps-btn"
                      aria-label={`Move ${f.label} up`}
                      disabled={i === 0 || busy}
                      onClick={() => swap.mutate({ a: f, b: list[i - 1] })}
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      className="ps-btn"
                      aria-label={`Move ${f.label} down`}
                      disabled={i === list.length - 1 || busy}
                      onClick={() => swap.mutate({ a: f, b: list[i + 1] })}
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      className="pr-link"
                      aria-label={`Remove ${f.label}`}
                      disabled={busy}
                      onClick={() => {
                        remove.reset();
                        setRemoving(f);
                      }}
                    >
                      Remove
                    </button>
                  </span>
                </div>
              ) : (
                <div className="ps-row sfield-row" key={f.id}>
                  <span className="ps-label">{f.label}</span>
                  {f.hint && <span className="sfield-hint">{f.hint}</span>}
                </div>
              ),
            )}
            {canManage &&
              (adding ? (
                <div className="ps-row sfield-row">
                  <input
                    className="bin one ps-name"
                    autoFocus
                    maxLength={60}
                    aria-label="New field's name"
                    placeholder="e.g. Hashtags"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.stopPropagation();
                        setAdding(false);
                      }
                      if (e.key === "Enter") addField();
                    }}
                  />
                  <input
                    className="bin one sfield-hint-in"
                    maxLength={200}
                    aria-label="New field's example"
                    placeholder="An example, shown in the empty box"
                    value={hint}
                    onChange={(e) => setHint(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") {
                        e.stopPropagation();
                        setAdding(false);
                      }
                      if (e.key === "Enter") addField();
                    }}
                  />
                  <span className="ps-acts">
                    <button type="button" className="btn primary sm" disabled={!name.trim() || busy} onClick={addField}>
                      {add.isPending ? "Adding…" : "Add"}
                    </button>
                    <button type="button" className="btn sm" onClick={() => setAdding(false)}>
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
                    setName("");
                    setHint("");
                    setAdding(true);
                  }}
                >
                  Add Field
                </button>
              ))}
          </div>
        </section>
      )}

      {removing && (
        <ConfirmDialog
          title={`Remove ${removing.label}?`}
          message="it comes off every client's Strategy, and Frank no longer reads it. What was written in it isn't shown again."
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
    </>
  );
}
