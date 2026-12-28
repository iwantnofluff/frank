// Run with: node --experimental-strip-types --test lib/concepts.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { monthDays, parseCritic, parsePlan, parseWritten, planPrompt, untraceable, writePrompt, type ConceptContext } from "./concepts.ts";

const ctx = (over: Partial<ConceptContext> = {}): ConceptContext => ({
  clientName: "Kickstart FC",
  when: "November 2026",
  days: monthDays("2026-11-01"),
  platforms: [{ key: "instagram", label: "Instagram", formats: [{ id: "ig_feed", label: "Instagram Post" }, { id: "ig_reel", label: "Instagram Reel" }] }],
  knowledge: [{ section: "Tone of Voice", title: "Voice", body: "Warm." }],
  proof: [{ id: "P1", claim: "UEFA C coaches", source: "Certificates." }],
  rules: ["Copy Don'ts: never mention price"],
  houseStyle: "Plain.",
  writingRules: [],
  levers: [{ id: "l1", name: "Authority", framework: "cialdini", definition: "Experts." }],
  strategy: null,
  planned: [{ date: "2026-11-05", name: "Existing" }],
  approvedPosts: [],
  clientFeedback: [],
  idea: null,
  ...over,
});

test("monthDays lists a month's days", () => {
  assert.equal(monthDays("2026-11-01").length, 30);
  assert.equal(monthDays("2028-02-01").at(-1), "2028-02-29");
});

test("the plan keeps slots inside the period, on the platforms asked for, with sane defaults", () => {
  const plan = parsePlan(
    'Here:\n{"dates":[{"name":"Diwali","date":"2026-11-08","why":"Big","use":true},{"name":"","date":""}],"slots":[{"date":"2026-11-08","time":"18:00","platform":"instagram","format":"ig_reel","feature":"Coaches","wiifm":"Better coaching","bucket":"Festive","levers":["Liking","Authority","Extra"],"funnel":"retention","dateHook":"Diwali","angle":"Greeting"},{"date":"2026-12-02","time":"late","format":"tiktok","funnel":"viral"}]}',
    ctx(),
  )!;
  assert.equal(plan.slots.length, 2);
  assert.deepEqual(plan.slots[0].levers, ["Liking", "Authority"]);
  assert.equal(plan.slots[0].dateHook, "Diwali");
  // Out of the month, an unknown format and funnel, a bad time: corrected.
  assert.deepEqual([plan.slots[1].date, plan.slots[1].format, plan.slots[1].platform, plan.slots[1].time, plan.slots[1].funnel], ["2026-11-30", "ig_feed", "instagram", "10:00", "awareness"]);
  assert.deepEqual(plan.dates.map((d) => d.name), ["Diwali"]);
  assert.equal(parsePlan("no json", ctx()), null);
});

test("written concepts must all come back; the critic's verdict follows its score", () => {
  const one = '{"concepts":[{"title":"A","visualConcept":"V","textOnImage":["1","2","3","4"],"copy":["c"],"approachNotes":"n","claims":[{"claim":"UEFA C coaches","source":"P1"},{"claim":"","source":"P2"}]}]}';
  const w = parseWritten(one, 1)!;
  assert.deepEqual(w[0].textOnImage, ["1", "2", "3"]);
  assert.equal(w[0].claims.length, 1);
  assert.equal(parseWritten(one, 2), null);
  const c = parseCritic('{"results":[{"score":4,"verdict":"keep","reasoning":"Weak hook."},{"score":"9","verdict":"keep","flags":["x"]}]}', 2)!;
  assert.deepEqual(c.map((r) => [r.score, r.verdict]), [[4, "rework"], [9, "keep"]]);
});

test("a claim not sourced to the Proof Bank is caught", () => {
  assert.deepEqual(untraceable([{ claim: "UEFA C coaches", source: "p1" }, { claim: "Best in Mumbai", source: "P9" }, { claim: "Award", source: "" }], ["P1"]), ["Best in Mumbai", "Award"]);
});

test("the plan prompt names the period, the planned days, the levers and the proof", () => {
  const p = planPrompt(ctx({ idea: "Coaches for Diwali" }), 3);
  assert.match(p, /Plan exactly 3 concept slots for November 2026/);
  assert.match(p, /rough idea, to build every slot around: Coaches for Diwali/);
  assert.match(p, /Already planned: 2026-11-05 "Existing"/);
  assert.match(p, /- Authority \(cialdini\): Experts\./);
  assert.match(p, /- P1: UEFA C coaches \(source: Certificates\.\)/);
  assert.match(p, /never mention price/);
});

test("levers are read as written: all of them to plan with, the slot's own with examples to write with", () => {
  const long = `${"What it is. ".repeat(40)}The end.`;
  const levers = [
    { id: "l1", name: "Loss Aversion", framework: "biases", definition: long, applications: "Name what waiting costs.", examples: "The spot you nearly had." },
    { id: "l2", name: "Liking", framework: "cialdini", definition: "People like us.", applications: null, examples: null },
  ];
  const plan = planPrompt(ctx({ levers }), 1);
  assert.match(plan, /The end\. How marketing uses it: Name what waiting costs\.\n- Liking \(cialdini\): People like us\.\n/);
  assert.doesNotMatch(plan, /The spot you nearly had/);
  const slot = { date: "2026-11-08", time: "18:00", platform: "instagram", format: "ig_reel", feature: "Coaches", wiifm: "Better", bucket: "Festive", levers: ["loss aversion"], funnel: "retention", dateHook: null, angle: "Greeting" };
  const write = writePrompt(ctx({ levers }), [slot]);
  assert.match(write, /## The slots' levers[\s\S]*Loss Aversion[\s\S]*Examples: The spot you nearly had\./);
  assert.doesNotMatch(write, /People like us/);
  assert.doesNotMatch(writePrompt(ctx(), [slot]), /The slots' levers/);
});

test("a regenerate carries the previous concept and the feedback; the team's verdicts reach every prompt", () => {
  const c = ctx({ teamFeedback: [{ title: "Sale post", verdict: "disliked", tags: ["Off-brand tone"], note: "Never mention discounts", levers: "Scarcity" }] });
  const slot = { date: "2026-11-08", time: "18:00", platform: "instagram", format: "ig_reel", feature: "Coaches", wiifm: "Better", bucket: "Festive", levers: ["Liking"], funnel: "retention", dateHook: null, angle: "Greeting" };
  const p = writePrompt(c, [slot], { previous: "BUY NOW", feedback: "Thumbs down. Note: too salesy" });
  assert.match(p, /This is a replacement/);
  assert.match(p, /Previous concept: BUY NOW/);
  assert.match(p, /Their feedback: Thumbs down\. Note: too salesy/);
  assert.match(planPrompt(c, 1), /- "Sale post" \(Scarcity\): disliked, Off-brand tone\. Note: Never mention discounts/);
});

test("ideas carry a short title; More Ideas names what to avoid", () => {
  const plan = parsePlan('{"slots":[{"title":"Coach Drills","date":"2026-11-03","angle":"Five drills."},{"date":"2026-11-04","angle":"A poll on grounds: which is nearest"}]}', ctx())!;
  assert.deepEqual(plan.slots.map((s) => s.title), ["Coach Drills", "A poll on grounds"]);
  const p = planPrompt(ctx(), 1, { kept: ["Coach Drills: Five drills."], dismissed: ["Ground Poll: a poll (Doesn't fit the date)"] });
  assert.match(p, /already in this set; don't repeat them:\n- Coach Drills: Five drills\./);
  assert.match(p, /dismissed these; avoid what made them wrong:\n- Ground Poll: a poll \(Doesn't fit the date\)/);
  assert.match(planPrompt(ctx(), 1), /Give each slot a short title/);
});

// Something to build on (phase193): with files attached, the plan is told
// what they are and asked for a note of them; the note comes back from the
// plan, and every prompt after carries it in place of the files.
test("files to build on: named in the plan, a note asked for and read back, then carried by every step", () => {
  const withFiles = planPrompt(ctx({ idea: "Beat this competitor ad" }), 2, undefined, { uploads: ["gift-box.png"], knowledge: ["Brand deck"] });
  assert.match(withFiles, /uploaded these to build on: gift-box\.png\. Build every slot around what they show and match their look/);
  assert.match(withFiles, /unless the rough idea says to do otherwise/);
  assert.match(withFiles, /From the client's Knowledge: Brand deck\./);
  assert.match(withFiles, /\{"referenceNote":"","dates"/);
  // Without files, no note is asked for.
  const plain = planPrompt(ctx(), 2);
  assert.doesNotMatch(plain, /referenceNote/);
  assert.doesNotMatch(plain, /Files attached/);

  const plan = parsePlan('{"referenceNote":"A red kraft gift box, hand-lettered type.","slots":[{"title":"Gift","date":"2026-11-03","angle":"A gift."}]}', ctx())!;
  assert.equal(plan.referenceNote, "A red kraft gift box, hand-lettered type.");
  assert.equal(parsePlan('{"slots":[{"title":"Gift","date":"2026-11-03","angle":"A gift."}]}', ctx())!.referenceNote, null);

  const later = ctx({ reference: "A red kraft gift box, hand-lettered type." });
  for (const p of [writePrompt(later, plan.slots), planPrompt(later, 1, { kept: [], dismissed: [] })]) {
    assert.match(p, /## What the account manager gave you to build on/);
    assert.match(p, /A red kraft gift box, hand-lettered type\./);
  }
  assert.doesNotMatch(writePrompt(ctx(), plan.slots), /gave you to build on/);
});
