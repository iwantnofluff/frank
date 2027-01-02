// A post's collection (phase262, decided directly, 2 Jan 2027): an optional
// label from its client's one list ("Diwali 2027"). Pure, so it's tested.

export interface Collection {
  id: string;
  name: string;
}

// In the filter, a post with none.
export const NO_COLLECTION = "none";

export const COLLECTION_MAX = 60;

export const tidyCollectionName = (name: string) => name.trim().replace(/\s+/g, " ");

// Those matching what's typed, and the name it would add: none while blank,
// or while the client has it already, whatever its capitals.
export function collectionMatches<C extends Collection>(collections: C[], typed: string): { matches: C[]; add: string | null } {
  const name = tidyCollectionName(typed);
  const q = name.toLowerCase();
  return {
    matches: q ? collections.filter((c) => c.name.toLowerCase().includes(q)) : collections,
    add: q && !collections.some((c) => c.name.toLowerCase() === q) ? name.slice(0, COLLECTION_MAX) : null,
  };
}

// The collections to filter by: those ticked that the client still has. A
// saved view can have one since deleted, or another client's (a view can be
// on several projects): with none left it filters nothing, rather than
// leave the table empty. As ticked until the client's list is known.
export function collectionsToShow(ticked: string[] | null, known: Collection[] | undefined): string[] | null {
  if (!ticked || !known) return ticked;
  const kept = ticked.filter((id) => id === NO_COLLECTION || known.some((c) => c.id === id));
  return ticked.length && !kept.length ? null : kept;
}

// What the filter lists: No Collection, then the collections on these posts
// and any other ticked, in the client's own order, the latest used first.
// Nothing to list when none is used.
export function collectionOptions(
  posts: { collection?: Collection | null }[],
  known: Collection[] | undefined,
  ticked: string[] | null,
): { value: string; label: string }[] {
  const byId = new Map<string, string>();
  for (const p of posts) if (p.collection) byId.set(p.collection.id, p.collection.name);
  for (const c of known ?? []) if (ticked?.includes(c.id)) byId.set(c.id, c.name);
  if (!byId.size) return [];
  const at = new Map((known ?? []).map((c, i) => [c.id, i]));
  const place = (id: string) => at.get(id) ?? at.size;
  const named = [...byId].map(([value, label]) => ({ value, label })).sort((a, b) => place(a.value) - place(b.value) || a.label.localeCompare(b.label));
  return [{ value: NO_COLLECTION, label: "No Collection" }, ...named];
}
