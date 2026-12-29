import { test } from "node:test";
import assert from "node:assert/strict";
import { invoiceFrom, type InvoiceTransaction } from "./invoice-list.ts";

const GROWTH = "pri_01m4029436mvsghxnh6ytbea0m";
const AGENCY = "pri_01m3zym21ahxm3424m3xjm94ft";
const PACK = "pri_01m9fadzgqkah0jqptamejg7e2";
const card = { status: "captured", method_details: { type: "card", card: { type: "visa", last4: "4242" } } };
const line = (price_id: string, quantity: number, subtotal: string, name = "Frank Growth") => ({
  price_id,
  quantity,
  product: { name },
  totals: { subtotal },
});
const txn = (over: Partial<InvoiceTransaction> = {}, lines = [line(GROWTH, 1, "12627")]) =>
  ({
    id: "txn_1",
    customer_id: "ctm_1",
    status: "completed",
    origin: "subscription_recurring",
    invoice_number: "1-1",
    billed_at: "2026-10-03T05:32:13Z",
    billing_period: { starts_at: "2026-10-03T05:32:13Z", ends_at: "2026-11-03T05:32:13Z" },
    currency_code: "USD",
    customer: { name: null, email: "a@example.com" },
    business: null,
    details: { totals: { subtotal: "12627", discount: "0", tax: "2273", credit: "0", grand_total: "14900" }, line_items: lines },
    payments: [{ status: "error", method_details: { type: "card", card: { type: "visa", last4: "0002" } } }, card],
    ...over,
  }) as InvoiceTransaction & { invoice_number: string };

test("invoiceFrom: a plan's month, paid with the card that went through", () => {
  const i = invoiceFrom(txn());
  assert.deepEqual([i.plan, i.kind, i.paidWith, i.billedTo, i.total, i.status], ["Growth", "Monthly", "Visa ending 4242", "a@example.com", "14900", "paid"]);
});

test("invoiceFrom: a plan change names the new plan, and the old one's unused time", () => {
  const i = invoiceFrom(txn({ origin: "subscription_update" }, [line(AGENCY, 1, "29576"), line(GROWTH, -1, "-12627")]));
  assert.deepEqual([i.plan, i.kind], ["Agency", "Plan change"]);
  assert.deepEqual(i.lines, [
    { label: "Agency", amount: "29576" },
    { label: "Growth, unused time", amount: "-12627" },
  ]);
});

test("invoiceFrom: AI requests are one-time, with no period", () => {
  const i = invoiceFrom(txn({ origin: "api", billing_period: null }, [line(PACK, 1, "18250", "AI Requests")]));
  assert.deepEqual([i.plan, i.kind, i.periodStart], ["1,000 AI requests", "One-time", null]);
});

test("invoiceFrom: an unpaid one, billed to the company, and a price Frank doesn't know", () => {
  const i = invoiceFrom(txn({ status: "past_due", payments: [], business: { name: "Before Ltd" } }, [line("pri_old", 1, "100", "Frank Studio")]));
  assert.deepEqual([i.status, i.paidWith, i.billedTo, i.plan, i.kind], ["overdue", null, "Before Ltd", "Studio", "Subscription"]);
});
