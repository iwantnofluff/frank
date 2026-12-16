// Thumbs up and down on comments and replies (phase223, direct
// instruction, 16 Dec 2026): one each, up or down; the same again takes it
// back.

export type ReactionKind = "up" | "down";

// A comment's thumbs: who gave each, by name, and this person's own.
export interface CommentReactions {
  up: string[];
  down: string[];
  mine: ReactionKind | null;
}

export const NO_REACTIONS: CommentReactions = { up: [], down: [], mine: null };

// Rows into each comment's thumbs, oldest first. "Mine" is the row whose
// key is the viewer's (their user id, or a guest's email).
export function groupReactions(
  rows: { comment_id: string; kind: ReactionKind; name: string; key: string }[],
  viewerKey: string | null,
): Map<string, CommentReactions> {
  const out = new Map<string, CommentReactions>();
  for (const r of rows) {
    const c = out.get(r.comment_id) ?? { up: [], down: [], mine: null };
    c[r.kind].push(r.name);
    if (viewerKey && r.key.toLowerCase() === viewerKey.toLowerCase()) c.mine = r.kind;
    out.set(r.comment_id, c);
  }
  return out;
}

// Pressing one, shown at once: the same again takes it back, the other
// moves it.
export function toggled(c: CommentReactions, kind: ReactionKind, myName: string): CommentReactions {
  const without = { up: c.up.filter((n) => !(c.mine === "up" && n === myName)), down: c.down.filter((n) => !(c.mine === "down" && n === myName)) };
  if (c.mine === kind) return { ...without, mine: null };
  return { ...without, [kind]: [...without[kind], myName], mine: kind };
}

// Who, for the hover: "Raj Rana, Daksh Yadav and 2 others".
export function whoReacted(names: string[], max = 8): string {
  if (names.length <= max) return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : (names[0] ?? "");
  const rest = names.length - max;
  return `${names.slice(0, max).join(", ")} and ${rest} ${rest === 1 ? "other" : "others"}`;
}

// A review link's (phase223): its list into the thumbs, a guest's own
// found by the contact name they picked.
export type LinkReaction = { name: string; kind: ReactionKind; guest: boolean };
export function fromLinkReactions(list: LinkReaction[] | undefined, guestName: string | null): CommentReactions {
  const out: CommentReactions = { up: [], down: [], mine: null };
  for (const r of list ?? []) {
    out[r.kind].push(r.name);
    if (guestName && r.guest && r.name === guestName) out.mine = r.kind;
  }
  return out;
}

// A guest pressing one on a link, shown at once in its list.
export function toggledLink(list: LinkReaction[] | undefined, kind: ReactionKind, guestName: string): LinkReaction[] {
  const mine = (list ?? []).find((r) => r.guest && r.name === guestName);
  const rest = (list ?? []).filter((r) => r !== mine);
  return mine?.kind === kind ? rest : [...rest, { name: guestName, kind, guest: true }];
}
