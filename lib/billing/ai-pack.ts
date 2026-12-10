import { packForPrice } from "./prices.ts";

// A paid Paddle transaction, as far as an AI request pack needs it
// (phase207).
export interface PaddleTransaction {
  id: string;
  status: string;
  billed_at?: string | null;
  currency_code: string;
  custom_data?: { kind?: string; agency_id?: string; bought_by?: string } | null;
  items: { price: { id: string } }[];
  details?: { totals?: { total?: string; tax?: string } };
}

export interface NewPack {
  agency_id: string;
  requests: number;
  paid_cents: number | null;
  currency: string;
  paddle_transaction_id: string;
  bought_by: string | null;
  bought_at: string;
  expires_at: string;
}

// The pack a completed transaction pays for, or null when it isn't one.
// The size comes from the price paid, never from what the checkout said.
// Kept 12 months from when it was paid (decided directly, 10 Dec 2026).
export function packFromTransaction(
  t: PaddleTransaction,
  occurredAt: string,
  // The pack a price is for (the catalog's, or a test's own).
  sizeOf: (priceId: string) => number | null = (id) => packForPrice(id),
): NewPack | null {
  if (t.custom_data?.kind !== "ai_pack" || !t.custom_data.agency_id) return null;
  if (t.status !== "completed" && t.status !== "paid") return null;
  const requests = t.items.length === 1 ? sizeOf(t.items[0].price.id) : null;
  if (!requests) return null;
  const bought = new Date(t.billed_at ?? occurredAt);
  const expires = new Date(bought);
  expires.setUTCFullYear(expires.getUTCFullYear() + 1);
  // What was paid before tax, in the currency's smallest unit as Paddle
  // gives it ("11900").
  const total = Number(t.details?.totals?.total);
  const tax = Number(t.details?.totals?.tax ?? 0);
  const paid_cents = Number.isFinite(total) && Number.isFinite(tax) && t.details?.totals?.total ? total - tax : null;
  return {
    agency_id: t.custom_data.agency_id,
    requests,
    paid_cents,
    currency: t.currency_code,
    paddle_transaction_id: t.id,
    bought_by: t.custom_data.bought_by ?? null,
    bought_at: bought.toISOString(),
    expires_at: expires.toISOString(),
  };
}
