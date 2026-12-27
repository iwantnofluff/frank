// Run with: node --experimental-strip-types --test lib/home.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { averageWait, duePosts, feedbackOn, mine, missingContent, missingText, needsAttention, readyToCheck, onTime, waitingPosts, weekAhead, type HomePost } from "./home.ts";

const now = new Date(2027, 0, 15, 12, 0);
const at = (d: number, h = 9) => new Date(2027, 0, d, h).toISOString();
const post = (id: string, over: Partial<HomePost> = {}): HomePost => ({
  id, name: id, format: "ig_feed", formats: ["ig_feed"], sizes: {}, stage: 2, exception: null, team_user_ids: [],
  scheduled_at: null, due_on: null, publish_on: null, published_at: null, approved_at: null, artwork_removed_at: null, status_id: null, status: null,
  project: { id: "p", name: "P", delivery: "scheduled", client: { id: "c", name: "C", logo_asset_id: null } },
  ...over,
});
const ids = (list: HomePost[]) => list.map((p) => p.id);

test("unfinished posts by when they're due", () => {
  const due = duePosts(
    [
      post("long-gone", { scheduled_at: at(2) }),
      post("this-morning", { scheduled_at: at(15, 9) }),
      post("tonight", { scheduled_at: at(15, 20) }),
      post("due-today", { due_on: "2027-01-15" }),
      post("seventh", { scheduled_at: at(22, 23) }),
      post("eighth", { scheduled_at: at(23, 0) }),
      post("no-date"),
      post("approved", { scheduled_at: at(2), stage: 5 }),
      post("live", { scheduled_at: at(2), published_at: at(2) }),
      post("called-off", { scheduled_at: at(2), status: { label: "Cancelled", hides_post: false } }),
      post("hidden", { scheduled_at: at(2), status: { label: "Dropped", hides_post: true } }),
    ],
    now,
  );
  assert.deepEqual([ids(due.overdue), ids(due.today), ids(due.next)], [["this-morning", "long-gone"], ["tonight", "due-today"], ["seventh"]]);
});

test("with the client, the longest wait first", () => {
  const w = waitingPosts(
    [post("new", { stage: 4 }), post("old", { stage: 4 }), post("unknown", { stage: 4 }), post("changes", { stage: 4, exception: "changes_requested" }), post("internal", { stage: 3 })],
    { new: at(14, 13), old: at(5) },
    now,
  );
  assert.deepEqual(w.map((x) => [x.post.id, x.days]), [["old", 10], ["new", 0], ["unknown", null]]);
  assert.equal(averageWait(w), 5);
  assert.equal(averageWait([]), null);
});

test("approved on time, of the month's posts due by now", () => {
  const r = onTime(
    [
      post("good", { scheduled_at: at(3), stage: 5, approved_at: at(2) }),
      post("late", { scheduled_at: at(4), stage: 6, approved_at: at(5) }),
      post("never", { due_on: "2027-01-06" }),
      post("off", { scheduled_at: at(4), status: { label: "Cancelled", hides_post: false } }),
      post("to-come", { scheduled_at: at(20) }),
      post("last-month", { scheduled_at: new Date(2026, 11, 20).toISOString() }),
    ],
    now,
    now,
  );
  assert.equal(r.due, 3);
  assert.equal(r.share, 1 / 3);
  assert.deepEqual(ids(r.missed), ["never", "late"]);
  assert.equal(onTime([], now, now).share, null);
});

test("the week ahead, today first, finished ones included", () => {
  const w = weekAhead(
    [post("b", { scheduled_at: at(15, 18) }), post("a", { scheduled_at: at(15, 8), stage: 5 }), post("last", { publish_on: "2027-01-21" }), post("after", { publish_on: "2027-01-22" }), post("due-only", { due_on: "2027-01-16" })],
    now,
  );
  assert.equal(w.length, 7);
  assert.deepEqual([ids(w[0].posts), ids(w[1].posts), ids(w[6].posts)], [["a", "b"], [], ["last"]]);
});

test("mine are the ones I'm on the team of", () => {
  assert.deepEqual(ids(mine([post("a", { team_user_ids: ["me", "you"] }), post("b", { team_user_ids: ["you"] })], "me")), ["a"]);
});

test("what's due soon with artwork or copy missing", () => {
  const none = { artwork: false, copy: false, copyOptional: false };
  const posts = [
    post("bare", { scheduled_at: at(18) }),
    post("words-only-missing", { scheduled_at: at(17), formats: ["ig_feed"] }),
    post("ready", { scheduled_at: at(16) }),
    post("website", { scheduled_at: at(19) }),
    post("overdue", { scheduled_at: at(3) }),
    post("later", { scheduled_at: at(28) }),
    post("unread", { scheduled_at: at(16) }),
  ];
  const content = {
    bare: none, "words-only-missing": { ...none, artwork: true }, ready: { artwork: true, copy: true, copyOptional: false },
    website: { artwork: true, copy: false, copyOptional: true }, overdue: none, later: none,
  };
  assert.deepEqual(ids(needsAttention(duePosts(posts, now), content)), ["words-only-missing", "bare"]);
  assert.equal(missingText(missingContent(posts[0], none)), "No artwork or copy yet");
  assert.equal(missingText(missingContent(posts[1], content["words-only-missing"])), "No copy yet");
  assert.equal(missingText([]), null);
});

test("ready to check: in Internal Review, not on hold, the soonest first", () => {
  const list = readyToCheck([
    post("no-date", { stage: 3 }),
    post("later", { stage: 3, scheduled_at: at(20) }),
    post("soon", { stage: 3, scheduled_at: at(16), status: { label: "Internal QC (Copy)", hides_post: false } }),
    post("held", { stage: 3, scheduled_at: at(16), status: { label: "Hold", hides_post: false } }),
    post("cancelled", { stage: 3, status: { label: "Cancel", hides_post: true } }),
    post("changes", { stage: 3, exception: "changes_requested" }),
    post("production", { stage: 2 }),
  ]);
  assert.deepEqual(ids(list), ["soon", "later", "no-date"]);
});

test("the client's open comments: unanswered first, then the oldest", () => {
  const said = (commentId: string, postId: string, d: number, replied = false) => ({ commentId, postId, body: "x", at: at(d), who: "A", loggedBy: null, source: null, replied });
  const list = feedbackOn(
    [post("a"), post("b"), post("off", { status: { label: "Cancel", hides_post: true } })],
    [said("new", "a", 14), said("answered", "a", 2, true), said("old", "b", 9), said("not-mine", "z", 1), said("off", "off", 1)],
  );
  assert.deepEqual(list.map((f) => f.said.commentId), ["old", "new", "answered"]);
  const zed = post("b", { project: { ...post("b").project, client: { id: "z", name: "Zed", logo_asset_id: null } } });
  const by = (key: "reply" | "date" | "client", dir: "asc" | "desc") =>
    feedbackOn([post("a"), zed], [said("new", "a", 14), said("answered", "a", 2, true), said("zed", "b", 9)], { key, dir }).map((f) => f.said.commentId);
  assert.deepEqual(by("date", "asc"), ["answered", "zed", "new"]);
  assert.deepEqual(by("date", "desc"), ["new", "zed", "answered"]);
  assert.deepEqual(by("client", "asc"), ["answered", "new", "zed"]);
  assert.deepEqual(by("client", "desc"), ["zed", "answered", "new"]);
  assert.deepEqual(by("reply", "desc"), ["answered", "zed", "new"]);
});
