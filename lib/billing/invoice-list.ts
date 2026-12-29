import { planById } from "../plans.ts";
import { paidWith } from "./payment-names.ts";
import { packForPrice, planForPrice } from "./prices.ts";

// Settings → Billing → Invoices: one invoice as the page shows it, from
// Paddle's transaction. Amounts are in the currency's minor units, as
// Paddle gives them.
export interface Invoice {
  id: string;
  number: string;
  billedAt: string | null;
  // What it's for: "Growth", or "1,000 AI requests".
  plan: string;
  // "Monthly", "Yearly", "Plan change" or "One-time".
  kind: string;
  periodStart: string | null;
  periodEnd: string | null;
  paidWith: string | null;
  billedTo: string | null;
  lines: { label: string; amount: string }[];
  subtotal: string;
  discount: string;
  tax: string;
  credit: string;
  total: string;
  currency: string;
  status: "paid" | "due" | "overdue";
}

export interface InvoiceTransaction {
  id: string;
  customer_id: string;
  status: string;
  origin: string;
  invoice_number: string | null;
  billed_at: string | null;
  billing_period: { starts_at: string; ends_at: string } | null;
  currency_code: string;
  customer?: { name: string | null; email: string } | null;
  business?: { name: string } | null;
  details: {
    totals: { subtotal: string; discount: string; tax: string; credit: string; grand_total: string };
    line_items: { price_id: string; quantity: number; product: { name: string }; totals: { subtotal: string } }[];
  };
  payments: { status: string; method_details: { type: string; card: { type: string; last4: string } | null } | null }[];
}

type Line = InvoiceTransaction["details"]["line_items"][number];

function nameOf(line: Line) {
  const plan = planForPrice(line.price_id);
  if (plan) return planById(plan.plan)?.name ?? plan.plan;
  const pack = packForPrice(line.price_id);
  if (pack) return `${pack.toLocaleString("en-US")} AI requests`;
  // A price Frank no longer sells: Paddle's own name for it.
  return line.product.name.replace(/^Frank /, "");
}

export function invoiceFrom(t: InvoiceTransaction & { invoice_number: string }): Invoice {
  const { totals, line_items: items } = t.details;
  // A plan change charges the new plan and takes off what's left of the old
  // one, as a line below zero.
  const bought = items.filter((l) => l.quantity > 0 && !l.totals.subtotal.startsWith("-"));
  const interval = bought.map((l) => planForPrice(l.price_id)?.interval).find(Boolean);
  const paid = t.payments.find((p) => p.status === "captured" && p.method_details)?.method_details;
  return {
    id: t.id,
    number: t.invoice_number,
    billedAt: t.billed_at,
    plan: (bought.length ? bought : items).map(nameOf).join(", "),
    kind:
      t.origin === "subscription_update"
        ? "Plan change"
        : interval === "annual"
          ? "Yearly"
          : interval === "monthly"
            ? "Monthly"
            : t.billing_period
              ? "Subscription"
              : "One-time",
    periodStart: t.billing_period?.starts_at ?? null,
    periodEnd: t.billing_period?.ends_at ?? null,
    paidWith: paid ? paidWith({ type: paid.type, brand: paid.card?.type ?? null, last4: paid.card?.last4 ?? null }) : null,
    billedTo: t.business?.name || t.customer?.name || t.customer?.email || null,
    lines: items.map((l) => ({
      label: bought.includes(l) ? nameOf(l) : `${nameOf(l)}, unused time`,
      amount: l.totals.subtotal,
    })),
    subtotal: totals.subtotal,
    discount: totals.discount,
    tax: totals.tax,
    credit: totals.credit,
    total: totals.grand_total,
    currency: t.currency_code,
    status: t.status === "billed" ? "due" : t.status === "past_due" ? "overdue" : "paid",
  };
}
