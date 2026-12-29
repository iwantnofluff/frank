import { threeLetterMonth } from "./short-date";

// A person's dates in the lists of people: Settings' Users, and a client's.

// When someone was added (direct instruction: a Date Added column): when
// they were invited, or, for whoever wasn't (the workspace's founder),
// when they joined.
export function addedAt(m: { invited_at?: string | null; accepted_at: string | null }): string | null {
  return m.invited_at ?? m.accepted_at ?? null;
}
export function addedOn(m: { invited_at?: string | null; accepted_at: string | null }): string {
  const at = addedAt(m);
  return at ? threeLetterMonth(new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })) : "—";
}

// Under "Invited" (direct instruction: say when someone hasn't joined): until
// when their link works, or that it's expired and needs resending. Only
// for viewers allowed to see invites (Owners, and whoever manages them).
export function inviteNote(
  m: { accepted_at: string | null; invite: { expires_at: string } | null; removed_at?: string | null },
  now: number,
): { text: string; late: boolean } | null {
  if (m.accepted_at || m.removed_at) return null;
  if (!m.invite) return null;
  const day = (iso: string) => threeLetterMonth(new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" }));
  return new Date(m.invite.expires_at).getTime() < now
    ? { text: `Link expired ${day(m.invite.expires_at)}. Resend it`, late: true }
    : { text: `Link works until ${day(m.invite.expires_at)}`, late: false };
}
