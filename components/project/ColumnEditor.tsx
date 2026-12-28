"use client";

import { useRef, useState } from "react";
import {
  BUILT_IN_PLACES,
  FIELD_SECTIONS,
  fieldSectionLabel,
} from "@/lib/field-sections";

export interface EditorColumn {
  key: string;
  label: string;
  // What it records, shown, not editable.
  typeLabel: string;
}

// The columns of a project's table, to choose and arrange (direct
// instruction), in the New Project window's Columns step and the table's
// Columns picker alike: drag a row to move it, tick to show it, rename it
// (when allowed), and take out one that was added (one in the New Project
// window not yet saved, or a table's own added column).
export function ColumnEditor({
  columns,
  hidden,
  onToggle,
  onReorder,
  onRename,
  onRemove,
  canRemove = (key) => key.startsWith("new:"),
  madeBy = () => "Frank",
  sectionOf,
  onSection,
}: {
  columns: EditorColumn[];
  hidden?: Set<string>;
  // Absent: no tick boxes (a project type's columns, chosen from as each
  // project is made, decided directly 7 Dec 2026).
  onToggle?: (key: string) => void;
  onReorder: (keys: string[]) => void;
  // Absent: names can't be changed here.
  onRename?: (key: string, label: string) => void;
  // Only for columns that can be taken out (canRemove).
  onRemove?: (key: string) => void;
  // Which can: by default one added in the New Project window and not yet
  // saved; on a table, its own added columns (never the standard ones).
  canRemove?: (key: string) => boolean;
  // Who made it: Frank, or the person who added it by name (direct
  // instruction, 28 Dec 2026: it said "You" to whoever looked).
  madeBy?: (key: string) => string;
  // Where a column shows in a post's window (phase206, decided directly 9
  // Dec 2026): null for one that can't be placed (Frank's own columns).
  sectionOf?: (key: string) => string | null;
  onSection?: (key: string, section: string) => void;
}) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [overKey, setOverKey] = useState<string | null>(null);
  // The line on the side it lands: above the row it's over when moving
  // up, below when moving down.
  const keys = columns.map((c) => c.key);
  const side =
    dragKey && overKey && keys.indexOf(overKey) > keys.indexOf(dragKey)
      ? "after"
      : "before";

  function drop(target: string) {
    if (!dragKey || dragKey === target) return;
    const keys = columns.map((c) => c.key);
    const from = keys.indexOf(dragKey);
    const to = keys.indexOf(target);
    keys.splice(from, 1);
    keys.splice(to, 0, dragKey);
    onReorder(keys);
  }

  // Where each shows in a post's window (phase206): a picker for one that
  // can be placed, else where it is, fixed for Frank's own (direct
  // instruction, 9 Dec 2026).
  const placing =
    !!sectionOf && !!onSection && columns.some((c) => sectionOf(c.key));
  const placeOf = (key: string) =>
    BUILT_IN_PLACES[key] ?? fieldSectionLabel(sectionOf?.(key)) ?? null;
  const removing = !!onRemove && columns.some((c) => canRemove(c.key));
  // A table (direct instruction, 9 Dec 2026): a heading over every column,
  // each row lined up under it. Fixed widths, so every row's line up (each
  // row is a grid of its own).
  const template = [
    "16px",
    ...(onToggle ? ["16px"] : []),
    "minmax(0, 1fr)",
    "136px",
    "136px",
    "160px",
    ...(removing ? ["20px"] : []),
  ].join(" ");

  return (
    <div
      className={`coled${placing ? " placing" : ""}`}
      role="group"
      aria-label="Columns"
      style={{ "--coled-cols": template } as React.CSSProperties}
    >
      <div className="coled-head" aria-hidden="true">
        <span />
        {onToggle && <span />}
        {/* In line with the names, inside the rename box's padding. */}
        <span className={onRename ? "coled-h-name" : undefined}>Column</span>
        {/* Frank's own, or one added (direct instruction, 9 Dec 2026: its
            own column, not a tag on the name). */}
        <span>Made by</span>
        <span>Type</span>
        <span>Tab &amp; Section</span>
        {removing && <span />}
      </div>
      {columns.map((c) => (
        <div
          key={c.key}
          className={`coled-row${dragKey === c.key ? " dragging" : ""}${overKey === c.key && dragKey !== c.key ? ` over ${side}` : ""}`}
          draggable
          onDragStart={(e) => {
            setDragKey(c.key);
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setOverKey(c.key);
          }}
          onDragLeave={() => setOverKey((k) => (k === c.key ? null : k))}
          onDrop={(e) => {
            e.preventDefault();
            drop(c.key);
            setDragKey(null);
            setOverKey(null);
          }}
          onDragEnd={() => {
            setDragKey(null);
            setOverKey(null);
          }}
        >
          <GripIcon className="coled-grip" />
          {onToggle && (
            <input
              type="checkbox"
              aria-label={`Show ${c.label}`}
              checked={!hidden?.has(c.key)}
              onChange={() => onToggle(c.key)}
            />
          )}
          <span className="coled-namecell">
            {onRename ? (
              <NameField
                label={c.label}
                onRename={(label) => onRename(c.key, label)}
              />
            ) : (
              <span className="coled-name">{c.label}</span>
            )}
          </span>
          <span className="coled-by" title={madeBy(c.key)}>
            {madeBy(c.key)}
          </span>
          <span className="coled-type" title={c.typeLabel}>
            {c.typeLabel}
          </span>
          {/* Where it shows in a post's window (phase206): a picker, else
              where it is. */}
          <span className="coled-secslot">
            {placing && sectionOf!(c.key) ? (
              <select
                className="coled-sec"
                aria-label={`Where ${c.label} shows in a post`}
                value={sectionOf!(c.key) ?? ""}
                onChange={(e) => onSection!(c.key, e.target.value)}
                // Not the row's drag.
                onMouseDown={(e) => e.stopPropagation()}
              >
                {FIELD_SECTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            ) : (
              <span className="coled-place">{placeOf(c.key) ?? "—"}</span>
            )}
          </span>
          {removing &&
            (canRemove(c.key) ? (
              <button
                type="button"
                className="coled-x"
                aria-label={`Remove ${c.label}`}
                onClick={() => onRemove!(c.key)}
              >
                {/* Drawn, not the × character, so it sits in the middle of
                    its square (direct instruction). */}
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M7 7l10 10M17 7L7 17" />
                </svg>
              </button>
            ) : (
              <span />
            ))}
        </div>
      ))}
    </div>
  );
}

// A column's name, editable in place: saved when left or on Enter, put
// back on Escape or if emptied.
function NameField({
  label,
  onRename,
}: {
  label: string;
  onRename: (label: string) => void;
}) {
  const [draft, setDraft] = useState(label);
  const [was, setWas] = useState(label);
  // Set by Escape, so the blur straight after doesn't save: it would still
  // see the typed name, the put-back one not drawn yet.
  const cancelled = useRef(false);
  if (label !== was) {
    setWas(label);
    setDraft(label);
  }
  return (
    <input
      className="coled-name coled-name-in"
      aria-label={`Name of ${label}`}
      value={draft}
      maxLength={40}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (cancelled.current) {
          cancelled.current = false;
          return;
        }
        const next = draft.trim();
        if (!next) setDraft(label);
        else if (next !== label) onRename(next);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          // Puts the name back without closing the Columns picker too.
          e.stopPropagation();
          cancelled.current = true;
          setDraft(label);
          e.currentTarget.blur();
        }
      }}
    />
  );
}

// The six dots to drag by: a Columns window's rows, and a table's column
// headings on hover (decided directly, 7 Dec 2026: the same either way).
export function GripIcon({ className }: { className: string }) {
  return (
    <span className={className} aria-hidden="true" title="Drag to move">
      <svg viewBox="0 0 24 24">
        <circle cx="9" cy="6" r="1.4" />
        <circle cx="15" cy="6" r="1.4" />
        <circle cx="9" cy="12" r="1.4" />
        <circle cx="15" cy="12" r="1.4" />
        <circle cx="9" cy="18" r="1.4" />
        <circle cx="15" cy="18" r="1.4" />
      </svg>
    </span>
  );
}
