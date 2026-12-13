import type { Analytics } from "./analytics.ts";

// A picked client, project or person against the workspace, and a person
// against their team type too (direct instruction, 13 Dec 2026): under each
// number, the same number for everyone's posts together (decided directly:
// not an average of each person's figure), in the same period and format.
// Only medians, averages and shares compare; a count (3 late sends) can't
// be set against everyone's, which is always bigger.

export type Better = "lower" | "higher";

export interface Metric {
  value: (a: Analytics) => number | null;
  better: Better;
}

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
};

// Whether the pick is better or worse than the comparison, or about the
// same: within 5% of it (or both nothing).
export function verdict(mine: number | null, theirs: number | null, better: Better): "better" | "worse" | "same" | null {
  if (mine === null || theirs === null) return null;
  const band = Math.max(Math.abs(theirs) * 0.05, 1e-9);
  if (Math.abs(mine - theirs) <= band) return "same";
  return (better === "lower" ? mine < theirs : mine > theirs) ? "better" : "worse";
}
