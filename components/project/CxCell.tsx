"use client";

import { useState } from "react";
import { optionText, type CustomColumnOption, type CustomColumnRow } from "@/hooks/use-custom-columns";
import { DateField } from "@/components/ui/DateField";
import { linkHref, tidyReferences } from "@/lib/links";

export function CxCell({
  column,
  value,
  onSave,
  readOnly = false,
}: {
  column: CustomColumnRow;
  value: string | number | boolean | string[] | null;
  onSave: (value: string | number | boolean | string[] | null) => void;
  // The project table's own cell editing is staff-only in the prototype
  // (`if(cell&&MODE!=="client"){...startEdit...}`) — this mirrors that.
  readOnly?: boolean;
}) {
  const [draft, setDraft] = useState(
    value === null || value === undefined ? "" : String(value),
  );

  // Stop the row's own onClick (navigate-to-creative) from firing when
  // interacting with a cell's controls.
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  if (column.type === "checkbox") {
    return (
      <div onClick={stop}>
        <input
          type="checkbox"
          checked={value === true}
          disabled={readOnly}
          onChange={(e) => onSave(e.target.checked)}
        />
      </div>
    );
  }

  // Typed fields say so as they're typed, not on leaving them, so the
  // window knows of a change however it's closed (26 Dec 2026).
  // Large Text: a box that grows (phase96).
  if (column.type === "long_text") {
    return (
      <div onClick={stop}>
        <textarea
          className="cxin cxin-long"
          rows={3}
          value={draft}
          disabled={readOnly}
          onChange={(e) => {
            setDraft(e.target.value);
            onSave(e.target.value || null);
          }}
        />
      </div>
    );
  }

  // Links: a box each, with Open and remove, as a post's references are
  // (direct instruction, 26 Dec 2026).
  if (column.type === "links") return <LinksField label={column.label} value={value} onSave={onSave} readOnly={readOnly} />;

  // Date: Frank's own date dropdown, kept as YYYY-MM-DD (phase96).
  if (column.type === "date") {
    return (
      <div onClick={stop}>
        <DateField
          className="cxin"
          value={draft}
          disabled={readOnly}
          onChange={(v) => {
            setDraft(v);
            onSave(v || null);
          }}
        />
      </div>
    );
  }

  if (column.type === "number") {
    return (
      <div onClick={stop}>
        <input
          className="cxin"
          type="number"
          value={draft}
          disabled={readOnly}
          onChange={(e) => {
            setDraft(e.target.value);
            onSave(e.target.value === "" ? null : Number(e.target.value));
          }}
        />
      </div>
    );
  }

  // Multiple Choice: each option a chip, ticked on and off, saved as the
  // list ticked (decided directly, 11 Dec 2026).
  if (column.type === "multi_select") {
    const picked = Array.isArray(value) ? value : typeof value === "string" && value ? [value] : [];
    return (
      <div className="cxmulti" onClick={stop} role="group" aria-label={column.label}>
        {(column.options ?? []).map((o) => {
          const on = picked.includes(o.value);
          return (
            <button
              key={o.value}
              type="button"
              className="chip"
              aria-pressed={on}
              disabled={readOnly}
              onClick={() => {
                const next = on ? picked.filter((v) => v !== o.value) : [...picked, o.value];
                onSave(next.length ? next : null);
              }}
            >
              {o.label}
            </button>
          );
        })}
      </div>
    );
  }

  if (column.type === "dropdown" || column.type === "status") {
    const options = column.options ?? [];
    const selected = options.find((o) => o.value === value);
    return (
      <div onClick={stop}>
        <select
          className="cxin"
          value={typeof value === "string" ? value : ""}
          disabled={readOnly}
          onChange={(e) => onSave(e.target.value || null)}
        >
          <option value="">—</option>
          {/* Options with a group listed under it as a heading; the one
              chosen reads with its group, as the closed list shows it. */}
          {groupRuns(options).map((run, i) => {
            const items = run.options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.value === value ? optionText(o) : o.label}
              </option>
            ));
            return run.group ? (
              <optgroup key={`${run.group}-${i}`} label={run.group}>
                {items}
              </optgroup>
            ) : (
              items
            );
          })}
        </select>
        {column.type === "status" && selected && (
          <span
            className="tag"
            style={{
              marginLeft: 6,
              background: selected.colour ? `${selected.colour}22` : "var(--blue-bg)",
              color: selected.colour ?? "var(--blue)",
            }}
          >
            {selected.label}
          </span>
        )}
      </div>
    );
  }

  return (
    <div onClick={stop}>
      <input
        className="cxin"
        type="text"
        value={draft}
        disabled={readOnly}
        onChange={(e) => {
          setDraft(e.target.value);
          onSave(e.target.value || null);
        }}
      />
    </div>
  );
}

function LinksField({
  label,
  value,
  onSave,
  readOnly,
}: {
  label: string;
  value: string | number | boolean | string[] | null;
  onSave: (value: string[] | null) => void;
  readOnly: boolean;
}) {
  // As typed, a box waiting to be filled included; only links are saved.
  const [links, setLinks] = useState<string[]>(() => {
    const saved = Array.isArray(value) ? value : value ? [String(value)] : [];
    return saved.length ? saved : [""];
  });
  const change = (next: string[]) => {
    setLinks(next);
    const kept = tidyReferences(next);
    onSave(kept.length ? kept : null);
  };
  return (
    <div onClick={(e) => e.stopPropagation()}>
      {links.map((link, i) => {
        const href = linkHref(link);
        return (
          <div className="refrow" key={i}>
            <input
              className="bin one"
              inputMode="url"
              aria-label={`${label} ${i + 1}`}
              placeholder="https://"
              value={link}
              disabled={readOnly}
              onChange={(e) => change(links.map((l, k) => (k === i ? e.target.value : l)))}
            />
            {href && (
              <a className="btn sm" href={href} target="_blank" rel="noreferrer" aria-label={`Open ${label} ${i + 1}`}>
                Open
              </a>
            )}
            {!readOnly && links.length > 1 && (
              <button type="button" className="refx" aria-label={`Remove ${label} ${i + 1}`} onClick={() => change(links.filter((_, k) => k !== i))}>
                ×
              </button>
            )}
          </div>
        );
      })}
      {!readOnly && (
        <button type="button" className="badd" onClick={() => setLinks([...links, ""])}>
          + Add {label}
        </button>
      )}
    </div>
  );
}

// Options in order, those in a row under the same group together.
function groupRuns(options: CustomColumnOption[]): { group?: string; options: CustomColumnOption[] }[] {
  const runs: { group?: string; options: CustomColumnOption[] }[] = [];
  for (const o of options) {
    const last = runs[runs.length - 1];
    if (last && last.group && last.group === o.group) last.options.push(o);
    else runs.push({ group: o.group, options: [o] });
  }
  return runs;
}
