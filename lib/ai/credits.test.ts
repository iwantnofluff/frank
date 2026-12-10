// Run with: node --experimental-strip-types --test lib/ai/credits.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { creditDecision, dataQuestionWeight, isAiPackSize, nearLimit } from "./credits.ts";

test("the allowance is used first, credits only for what it can't cover", () => {
  assert.deepEqual(creditDecision({ used: 5, allowance: 10, credits: 0 }, 1), { allowed: true, fromCredits: 0 });
  assert.deepEqual(creditDecision({ used: 9, allowance: 10, credits: 5 }, 2), { allowed: true, fromCredits: 1 });
  assert.deepEqual(creditDecision({ used: 10, allowance: 10, credits: 5 }, 2), { allowed: true, fromCredits: 2 });
});

test("refused when the allowance and credits together can't cover it", () => {
  assert.equal(creditDecision({ used: 10, allowance: 10, credits: 0 }, 1).allowed, false);
  assert.equal(creditDecision({ used: 10, allowance: 10, credits: 1 }, 2).allowed, false);
  assert.equal(creditDecision({ used: 9, allowance: 10, credits: 0 }, 2).allowed, false);
});

test("requests paid with credits don't eat into the credits a second time", () => {
  // 100 credits on a used-up allowance buy 100 requests, not 50.
  let s = { used: 10, allowance: 10, credits: 100 };
  let made = 0;
  while (creditDecision(s, 1).allowed) {
    const d = creditDecision(s, 1);
    s = { ...s, used: s.used + 1, credits: s.credits - d.fromCredits };
    made++;
  }
  assert.equal(made, 100);
});

test("a data question counts as 2 only past 500 posts", () => {
  assert.equal(dataQuestionWeight(0), 1);
  assert.equal(dataQuestionWeight(500), 1);
  assert.equal(dataQuestionWeight(501), 2);
});

test("only the packs on sale can be bought", () => {
  assert.equal(isAiPackSize(100), true);
  assert.equal(isAiPackSize(1000), true);
  assert.equal(isAiPackSize(250), false);
  assert.equal(isAiPackSize("100"), false);
});

test("the notice shows from 80% of the allowance", () => {
  assert.equal(nearLimit({ used: 79, allowance: 100, credits: 0 }), false);
  assert.equal(nearLimit({ used: 80, allowance: 100, credits: 0 }), true);
  assert.equal(nearLimit({ used: 0, allowance: 0, credits: 0 }), false);
});
