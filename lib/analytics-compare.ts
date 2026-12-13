import type { Analytics } from "./analytics.ts";

// A picked client, project or person against the workspace, and a person
// against their team type too (direct instruction, 13 Dec 2026): under each
// number, the same number for everyone's posts together (decided directly:
// not an average of each person's figure), in the same period and format.
// Medians, averages and shares compare as they are. A count (3 late sends)
// can't be set against everyone's, which is always bigger, so it compares
// as a rate instead: late sends of the posts sent, scope changes per post
// (direct instruction, 14 Dec 2026), the count kept as the card's number.

export type Better = "lower" | "higher";

export interface Metric {
  value: (a: Analytics) => number | null;
  better: Better;
  // A count compared as a rate: what the rate is of, shown beside it, and
  // how to write it.
  rate?: { label: string; show: (n: number | null) => string };
}

const share = (n: number, of: number) => (of ? n / of : null);
const pctOf = (label: string) => ({ label, show: (n: number | null) => (n === null ? "—" : `${Math.round(n * 100)}%`) });
const perPost = { label: "Per post", show: (n: number | null) => (n === null ? "—" : n < 1 ? n.toFixed(2) : n.toFixed(1)) };
// Written after the pick's own rate: "33% of approvals", "0.20 per post".

export const COMPARED: Record<string, Metric> = {
  sentAhead: { value: (a) => a.promise.medianDaysAhead, better: "higher" },
  promiseMet: { value: (a) => a.promise.metShare, better: "higher" },
  plannedAhead: { value: (a) => a.promise.medianDaysPlanned, better: "higher" },
  toApproval: { value: (a) => a.speed.medianDaysToApproval, better: "lower" },
  inConcept: { value: (a) => a.speed.medianDaysInStage.concept, better: "lower" },
  inInternal: { value: (a) => a.speed.medianDaysInStage.internal, better: "lower" },
  inClient: { value: (a) => a.speed.medianDaysInStage.client, better: "lower" },
  approvedBeforeLive: { value: (a) => a.speed.approvedOnTime, better: "higher" },
  artworkVersions: { value: (a) => a.quality.avgCreativeRounds, better: "lower" },
  copyVersions: { value: (a) => a.quality.avgCopyRounds, better: "lower" },
  firstTime: { value: (a) => a.quality.firstTimeRight, better: "higher" },
  changesRequested: { value: (a) => a.quality.changesRequestedShare, better: "lower" },
  turnaround: { value: (a) => a.accountability.medianTurnaroundHours, better: "lower" },
  toResolve: { value: (a) => a.feedback.medianDaysToResolve, better: "lower" },
  // Counts, as rates.
  lateSends: { value: (a) => share(a.promise.lateSends.length, a.promise.sent), better: "lower", rate: pctOf("Of sends") },
  lastMinute: { value: (a) => share(a.accountability.lastMinuteApprovals, a.approved), better: "lower", rate: pctOf("Of approvals") },
  afterLive: { value: (a) => share(a.accountability.approvedAfterLive, a.approved), better: "lower", rate: pctOf("Of approvals") },
  missedLive: { value: (a) => share(a.accountability.missedLive, a.posts), better: "lower", rate: pctOf("Of posts") },
  rework: { value: (a) => share(a.accountability.rework.artwork + a.accountability.rework.copy, a.posts), better: "lower", rate: perPost },
  scopeChanges: { value: (a) => share(a.accountability.scopeChanges, a.posts), better: "lower", rate: perPost },
  fromClient: { value: (a) => share(a.feedback.clientSide, a.posts), better: "lower", rate: perPost },
  unresolved: { value: (a) => share(a.feedback.unresolved, a.posts), better: "lower", rate: perPost },
};

// The same, for a row of the Clients, Projects or People table (GroupRow):
// which of its figures compare, and which way is better.
export const GROUP_COMPARED = {
  medianDaysToApproval: "lower",
  medianDaysInClientReview: "lower",
  avgCreativeRounds: "lower",
  firstTimeRight: "higher",
  changesRequestedShare: "lower",
  negativeShare: "lower",
  medianDaysAhead: "higher",
  metShare: "higher",
  medianTurnaroundHours: "lower",
} as const satisfies Record<string, Better>;

// Whether the pick is better or worse than the comparison, or about the
// same: within 5% of it (or both nothing).
export function verdict(mine: number | null, theirs: number | null, better: Better): "better" | "worse" | "same" | null {
  if (mine === null || theirs === null) return null;
  const band = Math.max(Math.abs(theirs) * 0.05, 1e-9);
  if (Math.abs(mine - theirs) <= band) return "same";
  return (better === "lower" ? mine < theirs : mine > theirs) ? "better" : "worse";
}
