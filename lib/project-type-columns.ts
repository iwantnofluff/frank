import { copyFieldsFor, frameLimits, formatsFor, hasVideoFormat } from "./formats.ts";

// A project type's columns (phase196, decided directly 6 and 7 Dec 2026):
// set in Workspace Settings → Project Types as names only, no ticks: which
// columns the type has, in order, renamed or not, with its own added and any
// of Frank's taken out. What's set there is the type's default; nothing of
// Frank's is assumed. A new project of the type then starts with every one
// of them ticked, choosing there which it shows. Pure, so it's tested on
// its own.

export type DraftColumnType = "text" | "long_text" | "number" | "date" | "dropdown" | "multi_select" | "checkbox" | "status" | "links";

export interface DraftColumn {
  label: string;
  type: DraftColumnType;
  options: { value: string; label: string; colour?: string; group?: string }[] | null;
  // Where it shows in a post's window (phase206); unset, Details.
  section?: string;
  // The few words under its name (direct instruction, 26 Dec 2026: Web's
  // Link, "Live or Staging"), as Frank's own columns have.
  hint?: string;
  // Who added it, by id; unset before 28 Dec 2026.
  by?: string;
}

// A type's columns: Frank's by key and its own as "new:<n>" in `added`, in
// order; Frank's it doesn't have in `removed`.
export interface TypeColumns {
  order: string[];
  labels: Record<string, string>;
  added: Record<string, DraftColumn>;
  removed: string[];
  // The format categories its posts are offered, if not every one
  // (decided directly, 11 Dec 2026: Paid Campaign's ad formats only).
  formatCategories?: string[];
  // How its work is done (decided directly, 19 Dec 2026): made in Frank
  // ("create", unset), or made elsewhere and reviewed here ("review": a
  // website, an email). A Project type's alone.
  workflow?: TypeWorkflow;
}

export type TypeWorkflow = "create" | "review";

// A new project's Columns step: the type's columns, which are ticked.
export interface ColumnsDraft {
  order: string[];
  hidden: string[];
  labels: Record<string, string>;
  added: Record<string, DraftColumn>;
}

// Frank's columns a type only has if it lists them (decided directly, 11
// Dec 2026: Live Date and a Meta ad's variants, for Paid Campaign): any other type has them taken
// out, to add back if wanted, rather than joining it at the end as a new
// column of Frank's otherwise would.
export const OPT_IN_COLUMNS = [
  "liveDate",
  // A Meta ad's variants (decided directly, 11 Dec 2026), Paid Campaign's.
  "captionA", "captionB", "captionC", "headlineA", "headlineB", "headlineC", "headlineD", "headlineE",
  // Where the finished work is (direct instruction, 26 Dec 2026): Web's
  // Final Asset. Elsewhere they're buttons under Creative till ticked.
  "finalAsset", "finalThumbnail",
  // A post's collection (decided directly, 2 Jan 2027: hidden to begin with).
  "collection",
];

// What a table hides: what's saved, and any of those columns its saved
// order hasn't got, never having chosen it.
export function hiddenWithOptIn(hidden: string[], order: string[] | null | undefined, builtInKeys: string[]): string[] {
  return [...new Set([...hidden, ...OPT_IN_COLUMNS.filter((k) => builtInKeys.includes(k) && !(order ?? []).includes(k))])];
}

// Every one of Frank's columns, as a type with none saved starts.
export function allColumns(builtInKeys: string[]): TypeColumns {
  const optIn = builtInKeys.filter((k) => OPT_IN_COLUMNS.includes(k));
  return { order: builtInKeys.filter((k) => !optIn.includes(k)), labels: {}, added: {}, removed: optIn };
}

// A type's saved columns, read against the columns Frank has now: one of
// Frank's since gone is dropped; one Frank adds later, neither listed nor
// taken out, joins at the end. Anything malformed is read as none saved.
// (Before 7 Dec 2026 a type also saved which were ticked; that's no longer
// the type's to say, and is ignored.)
export function typeColumns(builtInKeys: string[], stored: unknown): TypeColumns {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return allColumns(builtInKeys);
  const s = stored as Partial<TypeColumns>;
  const added: Record<string, DraftColumn> = {};
  for (const [key, col] of Object.entries(s.added && typeof s.added === "object" ? s.added : {})) {
    if (key.startsWith("new:") && col && typeof col.label === "string" && col.label.trim() && typeof col.type === "string") {
      added[key] = {
        label: col.label,
        type: col.type,
        options: Array.isArray(col.options) ? col.options : null,
        ...(typeof col.section === "string" ? { section: col.section } : {}),
        ...(typeof col.hint === "string" && col.hint.trim() ? { hint: col.hint.trim() } : {}),
        ...(typeof col.by === "string" ? { by: col.by } : {}),
      };
    }
  }
  const removed = (Array.isArray(s.removed) ? s.removed : []).filter((k): k is string => typeof k === "string" && builtInKeys.includes(k));
  const order: string[] = [];
  for (const k of Array.isArray(s.order) ? s.order : []) {
    if (typeof k === "string" && (builtInKeys.includes(k) || k in added) && !removed.includes(k) && !order.includes(k)) order.push(k);
  }
  // Its own columns missing from its order still belong to it.
  for (const k of Object.keys(added)) if (!order.includes(k)) order.push(k);
  for (const k of builtInKeys) {
    if (order.includes(k) || removed.includes(k)) continue;
    if (OPT_IN_COLUMNS.includes(k)) removed.push(k);
    else order.push(k);
  }
  const labels: Record<string, string> = {};
  for (const [k, v] of Object.entries(s.labels && typeof s.labels === "object" ? s.labels : {})) {
    if (builtInKeys.includes(k) && typeof v === "string" && v.trim()) labels[k] = v.trim();
  }
  const formatCategories = typeFormatCategories(stored);
  const workflow = typeWorkflow(stored);
  return { order, labels, added, removed, ...(formatCategories ? { formatCategories } : {}), ...(workflow === "review" ? { workflow } : {}) };
}

// A type's workflow: "review" for work made elsewhere and reviewed here,
// else "create" (anything unset or unknown).
export function typeWorkflow(stored: unknown): TypeWorkflow {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return "create";
  return (stored as { workflow?: unknown }).workflow === "review" ? "review" : "create";
}

// The format categories a type's posts are offered, or null for every one
// its kind of project has.
export function typeFormatCategories(stored: unknown): string[] | null {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) return null;
  const cats = (stored as { formatCategories?: unknown }).formatCategories;
  if (!Array.isArray(cats)) return null;
  const out = cats.filter((c): c is string => typeof c === "string" && !!c.trim());
  return out.length ? out : null;
}

// A new project of the type: all its columns, every one ticked (decided
// directly, 7 Dec 2026).
export function projectStart(type: TypeColumns): ColumnsDraft {
  return { order: [...type.order], hidden: [], labels: { ...type.labels }, added: { ...type.added } };
}

// What's saved on the new project: the step as left, with Frank's columns
// the type took out kept at the end, unticked, so its table's Columns
// picker can still bring one back.
export function projectColumns(draft: ColumnsDraft, removed: string[]): ColumnsDraft {
  const extra = removed.filter((k) => !draft.order.includes(k));
  return { ...draft, order: [...draft.order, ...extra], hidden: [...new Set([...draft.hidden, ...extra])] };
}

// A custom column's key is its first name slugged, with a suffix
// (hooks/use-create-custom-column.ts), and stays as it's renamed.
const slug = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");

// Whether a project's custom column is one its type gave it (Paid
// Campaign's Product to Headline, say): these sit in the post window's
// Details (decided directly, 4 Dec 2026), any other under Other Fields.
export function madeByType(columnKey: string, typeAdded: Record<string, DraftColumn> | undefined): boolean {
  return !!typeColumnFor(columnKey, typeAdded);
}

// The type's own column a project's column came from, if any.
export function typeColumnFor(columnKey: string, typeAdded: Record<string, DraftColumn> | undefined): DraftColumn | undefined {
  if (!typeAdded) return undefined;
  const base = columnKey.replace(/_[a-z0-9]+$/, "");
  return Object.values(typeAdded).find((c) => slug(c.label) === base);
}

// Who a project's own column is by, for "Made by": its type's columns are
// the type's, whoever made the project, unless it says who added them.
export function columnMaker(
  column: { key: string; created_by: string | null },
  typeAdded: Record<string, DraftColumn> | undefined,
): { id: string | null; otherwise: string } {
  const fromType = typeColumnFor(column.key, typeAdded);
  return fromType ? { id: fromType.by ?? null, otherwise: "Project Type" } : { id: column.created_by, otherwise: "Not recorded" };
}

// The words under a project's column's name, from its type; none for the
// project's own.
export function columnHint(columnKey: string, typeAdded: Record<string, DraftColumn> | undefined): string {
  return typeColumnFor(columnKey, typeAdded)?.hint ?? "";
}

// Frank's columns a Review type's posts have no field for (direct
// instruction, 26 Dec 2026: a column with nowhere to fill it in isn't
// offered): Production's, as its window has no Production tab, and any that
// none of its formats take. `alsoIn` is formats its posts are already in.
// Other Creative Set, offered to every type, doesn't bring Slides to them
// all: a project's first post in it does. Nor do social formats bring a
// Review type (Print and Events) Copy or Alt Text until a post is in one.
// A Create type offers them all, its window saying what each is for.
export function columnsWithoutField(stored: unknown, alsoIn: string[] = []): Set<string> {
  if (typeWorkflow(stored) !== "review") return new Set();
  const cats = typeFormatCategories(stored);
  const formats = [...formatsFor("continuous").filter((f) => (!cats || cats.includes(f.category)) && f.category !== "Social — organic").map((f) => f.id), ...alsoIn];
  const copy = copyFieldsFor(formats);
  return new Set([
    "voiceover",
    "imageOnText",
    "thumbnailText",
    ...(hasVideoFormat(formats) ? [] : ["finalThumbnail"]),
    ...(formats.some((f) => frameLimits([f]) && (f !== "general_set" || alsoIn.includes(f))) ? [] : ["slides"]),
    ...(copy.includes("alt") ? [] : ["altText"]),
    ...(copy.length ? [] : ["copy"]),
  ]);
}

// A type's columns, those with no field taken out of what it starts with.
export function withFieldsOnly(type: TypeColumns): TypeColumns {
  const none = columnsWithoutField(type);
  const gone = type.order.filter((k) => none.has(k));
  return gone.length ? { ...type, order: type.order.filter((k) => !none.has(k)), removed: [...type.removed, ...gone] } : type;
}
