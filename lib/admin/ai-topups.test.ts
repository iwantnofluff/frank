// Run with: node --experimental-strip-types --test lib/admin/ai-topups.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { summariseTopUps } from "./ai-topups.ts";

const pack = (agency_id: string, requests: number, used: number, paid_cents: number | null) => ({
  agency_id,
  requests,
  used,
  paid_cents,
  currency: "USD",
  expires_at: "2027-12-10T00:00:00Z",
});
const ev = (from_credits: number, weight = 1, output_tokens: number | null = 1_000_000) => ({
  agency_id: "a",
  model: "claude-sonnet-5-5",
  input_tokens: 0,
  cache_read_tokens: 0,
  output_tokens,
  weight,
  from_credits,
});

test("packs bought, used and paid, per workspace", () => {
  const t = summariseTopUps([pack("a", 100, 40, 2900), pack("a", 500, 0, 11900), pack("b", 100, 0, null)], []);
  assert.deepEqual(t.get("a"), { packs: 2, bought: 600, used: 40, paid: [{ currency: "USD", cents: 14800 }], dollars: 0, unpriced: 0 });
  assert.deepEqual(t.get("b")?.paid, []);
});

test("only what credits paid for is costed, part of a weighted request by its part", () => {
  // Sonnet 5.5 output is $10 a million tokens.
  const t = summariseTopUps([], [ev(0), ev(1), ev(1, 2), ev(1, 1, null)]);
  assert.equal(t.get("a")?.dollars, 15);
  assert.equal(t.get("a")?.unpriced, 1);
});
