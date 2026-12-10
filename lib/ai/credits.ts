// AI request top-ups (phase207, decided directly 10 Dec 2026): packs bought
// once, used after the plan's monthly allowance, the soonest-expiring
// first, kept 12 months.

export interface AllowanceStatus {
  // This month's requests by weight, counted ones only.
  used: number;
  // The plan's monthly allowance (with any extra Frank gave).
  allowance: number;
  // Top-up credits left in packs not yet expired.
  credits: number;
}

// Whether a request of this weight can go ahead, and how much of it comes
// from top-up credits: the allowance first, then credits. Credits spent
// leave the allowance as it is, so what's left of it never counts twice.
export function creditDecision(s: AllowanceStatus, weight: number): { allowed: boolean; fromCredits: number } {
  const allowanceLeft = Math.max(0, s.allowance - s.used);
  return {
    allowed: weight <= allowanceLeft + s.credits,
    fromCredits: Math.max(0, weight - allowanceLeft),
  };
}

// An Ask Frank question about the workspace's data counts as 2 requests
// once it has more than this many posts (decided directly, 10 Dec 2026): it
// reads every post, so it costs Frank several times a draft.
export const LARGE_WORKSPACE_POSTS = 500;

export function dataQuestionWeight(posts: number): 1 | 2 {
  return posts > LARGE_WORKSPACE_POSTS ? 2 : 1;
}

// The packs on sale (decided directly, 10 Dec 2026). Prices in USD.
export const AI_PACKS = [
  { requests: 100, price: 29 },
  { requests: 500, price: 119 },
  { requests: 1000, price: 219 },
] as const;

export type AiPackSize = (typeof AI_PACKS)[number]["requests"];

export function isAiPackSize(n: unknown): n is AiPackSize {
  return AI_PACKS.some((p) => p.requests === n);
}

// When the 80% notice shows (decided directly, 10 Dec 2026): most of the
// month's allowance used.
export function nearLimit(s: AllowanceStatus): boolean {
  return s.allowance > 0 && s.used >= s.allowance * 0.8;
}
