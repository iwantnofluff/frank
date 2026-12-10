import { requestCost } from "../ai/cost.ts";

// Frank Admin's line on a workspace's AI top-ups (phase207, decided
// directly 10 Dec 2026): the packs bought and used, what was paid, and what
// the requests paid for with them cost Frank, to see early if a pack's
// price ever gets near its cost.

export interface TopUpPackRow {
  agency_id: string;
  requests: number;
  used: number;
  paid_cents: number | null;
  currency: string | null;
  expires_at: string;
}

export interface TopUpEventRow {
  agency_id: string;
  model: string;
  input_tokens: number | null;
  cache_read_tokens: number | null;
  output_tokens: number | null;
  weight: number;
  from_credits: number;
}

export interface TopUps {
  packs: number;
  bought: number;
  used: number;
  // By currency, before tax.
  paid: { currency: string; cents: number }[];
  // What the requests paid for with credits cost Frank: a weighted request
  // part-paid with credits counts that part.
  dollars: number;
  unpriced: number;
}

export function summariseTopUps(packs: TopUpPackRow[], events: TopUpEventRow[]): Map<string, TopUps> {
  const out = new Map<string, TopUps>();
  const of = (id: string) => {
    if (!out.has(id)) out.set(id, { packs: 0, bought: 0, used: 0, paid: [], dollars: 0, unpriced: 0 });
    return out.get(id)!;
  };
  for (const p of packs) {
    const t = of(p.agency_id);
    t.packs += 1;
    t.bought += p.requests;
    t.used += p.used;
    if (p.paid_cents !== null && p.currency) {
      const c = t.paid.find((x) => x.currency === p.currency);
      if (c) c.cents += p.paid_cents;
      else t.paid.push({ currency: p.currency, cents: p.paid_cents });
    }
  }
  for (const e of events) {
    if (e.from_credits <= 0) continue;
    const t = of(e.agency_id);
    const cost = requestCost(e);
    if (cost === null) t.unpriced += 1;
    else t.dollars += (cost * e.from_credits) / Math.max(1, e.weight);
  }
  return out;
}
