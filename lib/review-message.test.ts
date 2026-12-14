import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewMessage } from "./review-message.ts";

const link = "https://x.beingfrank.app/review/hapi/smile/abc";

test("Link + Instructions, as written", () => {
  assert.equal(
    reviewMessage({ kind: "instructions", postName: "Don’t wait until you lose it all", others: false, link, canApprove: true }),
    [
      "Hello,",
      "",
      "The post \"Don’t wait until you lose it all\" is ready for review:",
      "",
      link,
      "",
      "No account needed.",
      "",
      "1. Open the link.",
      "2. Pick your name.",
      "3. Scroll down to comment. You can pause a video to comment on a specific moment.",
      "4. Hit Approve if you’re happy.",
      "",
      "Want to see your full content planner? Create a login using the same link. Optional.",
      "",
      "Any questions? Just reply here.",
    ].join("\n"),
  );
});

test("Link + Request, as written", () => {
  assert.equal(
    reviewMessage({ kind: "request", postName: "Don’t wait until you lose it all", others: false, link, canApprove: true }),
    [
      "Hello,",
      "",
      "The post \"Don’t wait until you lose it all\" is ready for review:",
      "",
      link,
      "",
      "Comment directly on anything you’d like changed, or hit Approve if you’re happy.",
      "",
      "Any questions? Just reply here.",
    ].join("\n"),
  );
});

test("several posts: one by name, and others", () => {
  for (const kind of ["request", "instructions"] as const) {
    const m = reviewMessage({ kind, postName: "Smile Week Reel", others: true, link, canApprove: true });
    assert.ok(m.includes('\n\nThe post "Smile Week Reel", and others are ready for review:\n\n'));
    assert.ok(!m.includes("project"));
  }
});

test("Link Only is the link", () => {
  assert.equal(reviewMessage({ kind: "link", postName: "T", others: false, link, canApprove: true }), link);
});

test("no Approve when the link can't approve", () => {
  const steps = reviewMessage({ kind: "instructions", postName: "T", others: false, link, canApprove: false });
  assert.ok(!steps.includes("Approve"));
  assert.ok(steps.includes("3. Scroll down") && !steps.includes("4."));
  const request = reviewMessage({ kind: "request", postName: "T", others: false, link, canApprove: false });
  assert.ok(request.includes("Comment directly on anything you’d like changed.\n"));
  assert.ok(!request.includes("Approve"));
});

test("Link + Post List: to the client, every post numbered, then the link", () => {
  const msg = reviewMessage({
    kind: "list",
    postName: "MCQ 1: taste",
    others: true,
    link: "https://x/r",
    canApprove: true,
    clientName: "ITO EN",
    postNames: ["MCQ 1: taste", "Bento vs tiffin", "The sugar spoon count"],
  });
  assert.equal(
    msg,
    [
      "Hi ITO EN,",
      "",
      "Please review the following posts and share your feedback:",
      "",
      "1. MCQ 1: taste",
      "2. Bento vs tiffin",
      "3. The sugar spoon count",
      "",
      "https://x/r",
      "",
      "Comment on anything you’d like changed, or approve the ones you’re happy with.",
    ].join("\n"),
  );
  // Without approving, it doesn't offer it.
  assert.ok(reviewMessage({ kind: "list", postName: "A", others: true, link: "l", canApprove: false, postNames: ["A", "B"] }).endsWith("Comment on anything you’d like changed."));
});
