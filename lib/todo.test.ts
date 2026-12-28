// Run with: node --experimental-strip-types --test lib/todo.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { isPutOff, todoList, tomorrow, type TodoInput } from "./todo.ts";
import type { ClientFeedback, HomePost } from "./home.ts";

const now = new Date(2027, 0, 15, 12, 0);
const at = (d: number, h = 9) => new Date(2027, 0, d, h).toISOString();
const post = (id: string, over: Partial<HomePost> = {}): HomePost => ({
  id, name: id, format: "ig_feed", formats: ["ig_feed"], sizes: {}, stage: 2, exception: null, team_user_ids: ["amy", "cal", "dee"],
  scheduled_at: at(17), due_on: null, publish_on: null, published_at: null, approved_at: null, artwork_removed_at: null, status_id: null, status: null,
  project: { id: "p", name: "P", delivery: "scheduled", client: { id: "c", name: "C", logo_asset_id: null } },
  ...over,
});
const said = (postId: string, d: number, replied = false): ClientFeedback => ({ commentId: `c-${postId}-${d}`, postId, body: "x", at: at(d), who: "Chavi", loggedBy: null, source: null, replied });
const has = (artwork: boolean, copy: boolean) => ({ artwork, copy, copyOptional: false });
const team = { amy: { name: "Amy", role: "account_management" as const }, cal: { name: "Cal", role: "content" as const }, dee: { name: "Dee", role: "design" as const } };
const list = (posts: HomePost[], over: Partial<TodoInput> = {}) => todoList({ posts, feedback: [], content: {}, sentAt: {}, team, userId: null, now, ...over });
const steps = (posts: HomePost[], over: Partial<TodoInput> = {}) => list(posts, over).todo.map((t) => [t.post.id, t.kind]);

test("each post's next step", () => {
  const content = { bare: has(false, false), ready: has(true, true), checking: has(true, true), later: has(false, false) };
  assert.deepEqual(
    Object.fromEntries(
      steps(
        [
          post("bare"), post("ready"), post("checking", { stage: 3 }), post("changes", { stage: 4, exception: "changes_requested" }), post("asked", { stage: 4 }), post("waiting", { stage: 4 }),
          // Nothing to do on these.
          post("later", { scheduled_at: at(28) }), post("held", { stage: 3, status: { label: "On Hold", hides_post: false } }), post("approved", { stage: 5 }),
          post("off", { status: { label: "Cancelled", hides_post: false } }), post("just-sent", { stage: 4 }), post("live", { stage: 6, published_at: at(2) }),
        ],
        { content, feedback: [said("asked", 14), said("waiting", 13, true)], sentAt: { waiting: at(9), "just-sent": at(15, 10) } },
      ),
    ),
    { bare: "content", ready: "finish", checking: "check", changes: "changes", asked: "reply", waiting: "chase" },
  );
});

test("whose it is, by role; everyone's on it when nobody has the role", () => {
  const content = { a: has(false, false), b: has(false, true) };
  const of = (userId: string, posts = [post("a")]) => list(posts, { content, userId }).todo.map((t) => t.text);
  assert.deepEqual(of("cal"), ["Write the copy"]);
  assert.deepEqual(of("dee"), ["Add the artwork"]);
  assert.deepEqual(of("amy"), []);
  assert.deepEqual(of("cal", [post("b", { team_user_ids: ["amy", "cal"] })]), ["Add the artwork"]);
  assert.deepEqual(list([post("a")], { content }).todo[0].who, ["dee", "cal"]);
  const waiting = { sentAt: { w: at(9) } };
  assert.deepEqual(list([post("w", { stage: 4 })], { ...waiting, userId: "cal" }).todo, []);
  assert.equal(list([post("w", { stage: 4 })], { ...waiting, userId: "amy" }).todo[0].why, "With them for 6 days · Due Sun 17 Jan");
});

test("the most urgent first", () => {
  const content = { late: has(true, false), friday: has(true, false), both: has(false, false), checked: has(true, true) };
  assert.deepEqual(
    steps([post("friday", { scheduled_at: at(20) }), post("both", { scheduled_at: at(20) }), post("late", { scheduled_at: at(13) }), post("checked", { stage: 3, scheduled_at: null }), post("asked", { stage: 4, scheduled_at: at(16) })], {
      content,
      feedback: [said("asked", 14)],
    }).map(([id]) => id),
    ["late", "asked", "both", "friday", "checked"],
  );
});

test("long past its date is apart, unless the client has just asked", () => {
  const old = { scheduled_at: new Date(2026, 11, 20).toISOString() };
  const r = list([post("old", old), post("older", { scheduled_at: new Date(2026, 10, 20).toISOString() }), post("asked", old), post("two-weeks", { scheduled_at: at(1), stage: 3 })], {
    feedback: [said("asked", 14)],
    content: { "two-weeks": has(true, true) },
  });
  assert.deepEqual(r.old.map((t) => t.post.id), ["old", "older"]);
  assert.deepEqual(r.todo.map((t) => [t.post.id, t.why]), [["asked", "They commented yesterday · 26 days overdue"], ["two-weeks", "14 days overdue"]]);
});

test("put off until tomorrow, that step only", () => {
  const [t] = list([post("a")], { content: { a: has(false, false) } }).todo;
  const off = { creative_id: "a", kind: "content" as const, until: tomorrow(now).toISOString() };
  assert.equal(isPutOff(t, [off], now), true);
  assert.equal(isPutOff(t, [off], new Date(2027, 0, 16, 8)), false);
  assert.equal(isPutOff({ ...t, kind: "reply" }, [off], now), false);
});
