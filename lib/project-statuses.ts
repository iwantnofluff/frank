import { exceptionLabel, stageLabel, type Exception } from "./stage-labels.ts";

// A stage's statuses as the pill shows them (phase123, direct
// instruction): numbered by stage and lettered in order, 3a, 3b, 3c…
export interface StatusLike {
  id: string;
  stage: number;
  label: string;
}

export interface StatusOption {
  id: string;
  code: string;
  label: string;
  text: string;
}

export function statusOptions(statuses: StatusLike[] | undefined, stage: number): StatusOption[] {
  return (statuses ?? [])
    .filter((s) => s.stage === stage)
    .map((s, i) => {
      // a to z, then aa, ab… should a stage ever have more than 26.
      const n = i;
      const letter = n < 26 ? String.fromCharCode(97 + n) : String.fromCharCode(96 + Math.floor(n / 26)) + String.fromCharCode(97 + (n % 26));
      const code = `${stage}${letter}`;
      return { id: s.id, code, label: s.label, text: `${code}. ${s.label}` };
    });
}

// The same from every list at once (the Dashboard's posts are many
// clients'): lettered in the list its own status is in.
export function postStatusIn(post: Parameters<typeof postStatusText>[0], all: (StatusLike & { client_id: string | null })[] | undefined, delivery: "scheduled" | "continuous"): string {
  const own = post.status_id ? all?.find((s) => s.id === post.status_id) : undefined;
  return postStatusText(post, own && all!.filter((s) => s.client_id === own.client_id), delivery);
}

// A post's status in words, as its pill says it: its stage's status
// ("3b. Internal QC") where it has one, else the stage ("3. Internal
// Review"), or Changes Requested / Rejected. On the calendar (direct
// instruction, 3 Dec 2026).
export function postStatusText(
  post: { stage: number; status_id: string | null; exception: Exception | null },
  statuses: StatusLike[] | undefined,
  delivery: "scheduled" | "continuous",
): string {
  if (post.exception) return exceptionLabel(post.exception);
  const own = post.status_id ? statusOptions(statuses, post.stage).find((o) => o.id === post.status_id) : undefined;
  return own?.text ?? `${post.stage}. ${stageLabel(post.stage, delivery)}`;
}
