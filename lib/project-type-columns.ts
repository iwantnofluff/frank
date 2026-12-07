// A project type's default columns (phase196, decided directly 6 Dec 2026):
// the New Project window's Columns step as it was left in Workspace
// Settings → Project Types. Frank's own columns by key, the type's own as
// "new:<n>" in `added`. Pure, so it's tested on its own.

export type DraftColumnType = "text" | "long_text" | "number" | "date" | "dropdown" | "checkbox" | "status";

export interface DraftColumn {
  label: string;
  type: DraftColumnType;
  options: { value: string; label: string; colour?: string }[] | null;
}

export interface ColumnsDraft {
  order: string[];
  hidden: string[];
  labels: Record<string, string>;
  added: Record<string, DraftColumn>;
}

// Frank's own columns as they come: in their order, its usual ones unticked.
export function standardColumns(builtInKeys: string[], defaultHidden: string[]): ColumnsDraft {
  return { order: [...builtInKeys], hidden: builtInKeys.filter((k) => defaultHidden.includes(k)), labels: {}, added: {} };
}

// A type's columns to start a project from, read against the columns Frank
// has now: none saved is Frank's own as they come; a column of Frank's
// since gone is dropped, and one added since follows at the end, unticked
// (as Paid Campaign's did). Anything malformed falls back to the standard.
export function typeColumns(builtInKeys: string[], defaultHidden: string[], stored: unknown): ColumnsDraft {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return standardColumns(builtInKeys, defaultHidden);
  const s = stored as Partial<ColumnsDraft>;
  const added: Record<string, DraftColumn> = {};
  for (const [key, col] of Object.entries(s.added && typeof s.added === "object" ? s.added : {})) {
    if (key.startsWith("new:") && col && typeof col.label === "string" && col.label.trim() && typeof col.type === "string") {
      added[key] = { label: col.label, type: col.type, options: Array.isArray(col.options) ? col.options : null };
    }
  }
  const known = (k: unknown): k is string => typeof k === "string" && (builtInKeys.includes(k) || k in added);
  const order: string[] = [];
  for (const k of Array.isArray(s.order) ? s.order : []) if (known(k) && !order.includes(k)) order.push(k);
  // Added columns missing from the order still belong to the type.
  for (const k of Object.keys(added)) if (!order.includes(k)) order.push(k);
  const since = builtInKeys.filter((k) => !order.includes(k));
  const hidden = [...new Set([...(Array.isArray(s.hidden) ? s.hidden : []).filter((k) => known(k)), ...since])];
  const labels: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.labels && typeof s.labels === "object" ? s.labels : {})) {
    if (builtInKeys.includes(k) && typeof v === "string" && v.trim()) labels[k] = v.trim();
  }
  return { order: [...order, ...since], hidden, labels, added };
}

// What's kept for a type: none when it's Frank's own as they come, so a
// type left alone follows Frank's columns as they change.
export function columnsToStore(draft: ColumnsDraft, builtInKeys: string[], defaultHidden: string[]): ColumnsDraft | null {
  const std = standardColumns(builtInKeys, defaultHidden);
  const same =
    draft.order.join() === std.order.join() &&
    [...draft.hidden].sort().join() === [...std.hidden].sort().join() &&
    Object.keys(draft.labels).length === 0 &&
    Object.keys(draft.added).length === 0;
  return same ? null : draft;
}

// A custom column's key is its first name slugged, with a suffix
// (hooks/use-create-custom-column.ts), and stays as it's renamed.
const slug = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

// Whether a project's custom column is one its type gave it (Paid
// Campaign's Product to Headline, say): these sit in the post window's
// Details (decided directly, 4 Dec 2026), any other under Other Fields.
export function madeByType(columnKey: string, typeAdded: Record<string, DraftColumn> | undefined): boolean {
  if (!typeAdded) return false;
  const base = columnKey.replace(/_[a-z0-9]+$/, "");
  return Object.values(typeAdded).some((c) => slug(c.label) === base);
}
