// Who did something, and from where (direct instruction, 24 Dec 2026):
// "Arjun Shah from Jabu Kothari", "Aditya Agarwal from No Fluff". Said the
// same in Notifications, the mention pop-up, Activity, Slack and email.
// Logged by the team for the client, or with no name kept, it's the client
// itself: "Jabu Kothari, via Raj Rana (WhatsApp),".
export interface Who {
  name: string | null;
  // The client, or the agency for its own team; null when not known.
  from: string | null;
  // lib/comment-for-client.ts's viaText, when logged for the client.
  via?: string | null;
}

// The name, shown bold, and the words after it.
export function whoParts({ name, from, via }: Who): { name: string; rest: string } {
  if (via) return { name: from ?? "The client", rest: `, ${via},` };
  if (!name) return { name: from ?? "The client", rest: "" };
  return { name, rest: from ? ` from ${from}` : "" };
}

export function whoText(who: Who): string {
  const { name, rest } = whoParts(who);
  return name + rest;
}
