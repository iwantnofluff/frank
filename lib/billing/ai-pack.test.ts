// Run with: node --experimental-strip-types --test lib/billing/ai-pack.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { packFromTransaction, type PaddleTransaction } from "./ai-pack.ts";

const txn = (over: Partial<PaddleTransaction> = {}): PaddleTransaction => ({
  id: "txn_1",
  status: "completed",
  billed_at: "2026-12-10T08:00:00Z",
  currency_code: "USD",
  custom_data: { kind: "ai_pack", agency_id: "ag1", bought_by: "u1" },
  items: [{ price: { id: "pri_unknown" } }],
  details: { totals: { total: "12852", tax: "952" } },
  ...over,
});

test("not a pack: a plan's transaction, or a price that isn't a pack's", () => {
  assert.equal(packFromTransaction(txn({ custom_data: { agency_id: "ag1" } }), "2026-12-10T08:00:00Z"), null);
  assert.equal(packFromTransaction(txn(), "2026-12-10T08:00:00Z"), null);
});

const size = (id: string) => (id === "pri_500" ? 500 : null);

test("a paid pack: its size from the price, kept 12 months, what was paid before tax", () => {
  const p = packFromTransaction(txn({ items: [{ price: { id: "pri_500" } }] }), "2026-12-10T09:00:00Z", size);
  assert.deepEqual(p, {
    agency_id: "ag1",
    requests: 500,
    paid_cents: 11900,
    currency: "USD",
    paddle_transaction_id: "txn_1",
    bought_by: "u1",
    bought_at: "2026-12-10T08:00:00.000Z",
    expires_at: "2027-12-10T08:00:00.000Z",
  });
});

test("not yet paid, or more than one thing bought: no pack", () => {
  assert.equal(packFromTransaction(txn({ status: "ready", items: [{ price: { id: "pri_500" } }] }), "2026-12-10T09:00:00Z", size), null);
  assert.equal(
    packFromTransaction(txn({ items: [{ price: { id: "pri_500" } }, { price: { id: "pri_500" } }] }), "2026-12-10T09:00:00Z", size),
    null,
  );
});

test("the sandbox catalog's pack prices, each to its size", async () => {
  const { packForPrice, packPriceFor } = await import("./prices.ts");
  assert.equal(packForPrice("pri_01m9fabertx9nt4r55phq8j0py", "sandbox"), 100);
  assert.equal(packForPrice("pri_01m9facx65snrccjahfw3n4zb4", "sandbox"), 500);
  assert.equal(packForPrice("pri_01m9fadzgqkah0jqptamejg7e2", "sandbox"), 1000);
  assert.equal(packPriceFor(100, "production"), null);
});
