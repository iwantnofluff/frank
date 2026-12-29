"use client";

import { useState } from "react";
import { errorMessage } from "@/lib/errors";

// One detail of a workspace or a client, changed and saved on its row
// (Workspace Profile, Client Profile). Plain text for anyone who can't
// change it (direct instruction: a disabled box still read as editable).
export function TextRow({
  label,
  hint,
  saved,
  canEdit,
  onSave,
  required = false,
  long = false,
  maxLength,
  placeholder,
}: {
  label: string;
  hint: string;
  saved: string;
  canEdit: boolean;
  onSave: (value: string) => Promise<unknown>;
  required?: boolean;
  long?: boolean;
  maxLength?: number;
  placeholder?: string;
}) {
  const [value, setValue] = useState(saved);
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<unknown>(null);
  const next = value.trim();
  const dirty = next !== saved && (!required || next !== "");
  const box = {
    "aria-label": label,
    value,
    maxLength,
    placeholder,
    onChange: (e: { target: { value: string } }) => {
      setValue(e.target.value);
      setState("idle");
      setError(null);
    },
  };

  async function save() {
    setState("saving");
    setError(null);
    try {
      await onSave(next);
      setValue(next);
      setState("saved");
    } catch (e) {
      setError(e);
      setState("idle");
    }
  }

  return (
    <div className="srow">
      <span className="sl">
        <b>{label}</b>
        <span>
          {hint}
          {canEdit && long && maxLength && ` (${value.length}/${maxLength})`}
        </span>
        {!!error && <span className="autherr">{errorMessage(error, "Couldn't save")}</span>}
      </span>
      {!canEdit ? (
        <span className={`srow-val${long ? " long" : ""}`}>{saved || "Not set"}</span>
      ) : (
        <>
          {state === "saved" && !dirty && (
            <span className="sub" role="status" style={{ margin: 0 }}>
              Saved
            </span>
          )}
          {long ? <textarea className="bin srow-in long" rows={4} {...box} /> : <input className="bin one srow-in" {...box} />}
          <button type="button" className="btn primary sm" aria-label={`Save ${label.toLowerCase()}`} disabled={!dirty || state === "saving"} onClick={save}>
            {state === "saving" ? "Saving…" : "Save"}
          </button>
        </>
      )}
    </div>
  );
}
