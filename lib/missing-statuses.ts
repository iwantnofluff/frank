// The agency's statuses a client with its own list doesn't have (direct
// instruction, 10 Dec 2026): none of the same name, capitals aside, in the
// same stage. Shown on Client Settings → Statuses to add, as the client's
// own list is a copy that agency changes don't reach.

export interface StatusLike {
  stage: number;
  label: string;
  position: number;
  hides_post: boolean;
}

const key = (s: { stage: number; label: string }) => `${s.stage}:${s.label.trim().toLowerCase()}`;

export function missingStatuses<T extends StatusLike>(agency: T[], own: StatusLike[]): T[] {
  const have = new Set(own.map(key));
  return agency
    .filter((s) => !have.has(key(s)))
    .sort((a, b) => a.stage - b.stage || a.position - b.position);
}

// Where an added one goes: the end of its stage in the client's list.
export function nextPosition(own: StatusLike[], stage: number): number {
  return Math.max(-1, ...own.filter((s) => s.stage === stage).map((s) => s.position)) + 1;
}
