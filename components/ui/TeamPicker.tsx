"use client";

// A post's Team (phase87, direct instruction: several people, not one
// Lead): who's on it as chips, in the order picked, each removable, and
// "+ Add someone" listing the rest of the team, the same pattern as a
// project's People.
export function TeamPicker({
  id,
  options,
  value,
  onChange,
  compact = false,
}: {
  id?: string;
  // Each with their role on the project, shown after the name (direct
  // instruction, 8 Dec 2026), in the list and on their chip.
  options: { id: string; name: string; role?: string | null }[];
  value: string[];
  onChange: (ids: string[]) => void;
  // In a table cell: smaller, on one line.
  compact?: boolean;
}) {
  const nameOf = (uid: string) => options.find((o) => o.id === uid)?.name ?? "Someone";
  const roleOf = (uid: string) => options.find((o) => o.id === uid)?.role ?? null;
  const rest = options.filter((o) => !value.includes(o.id));
  return (
    // With everyone on the post there's no + Add to go to: the field itself
    // takes the focus then, so Update Team still lands on it.
    <div className={`teampick${compact ? " compact" : ""}`} id={rest.length ? undefined : id} tabIndex={rest.length ? undefined : -1}>
      {value.map((uid) => (
        <span className="tchip" key={uid}>
          {nameOf(uid)}
          {roleOf(uid) && <span className="tchip-role">({roleOf(uid)})</span>}
          <button
            type="button"
            aria-label={`Take ${nameOf(uid)} off this post`}
            onClick={() => onChange(value.filter((v) => v !== uid))}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </span>
      ))}
      {rest.length > 0 && (
        <select
          id={id}
          className={compact ? "ecell one" : "bin one"}
          aria-label="Add someone to this post's team"
          value=""
          onChange={(e) => {
            if (e.target.value) onChange([...value, e.target.value]);
          }}
        >
          <option value="">{compact ? "+ Add" : value.length ? "+ Add someone" : "Nobody yet: + Add someone"}</option>
          {rest.map((o) => (
            <option key={o.id} value={o.id}>
              {o.role ? `${o.name} (${o.role})` : o.name}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
