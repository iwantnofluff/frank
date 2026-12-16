import { test } from "node:test";
import assert from "node:assert/strict";
import { fromLinkReactions, groupReactions, toggled, toggledLink, whoReacted, NO_REACTIONS } from "./comment-reactions.ts";

test("groups each comment's thumbs by name, with the viewer's own", () => {
  const m = groupReactions(
    [
      { comment_id: "a", kind: "up", name: "Raj", key: "u1" },
      { comment_id: "a", kind: "up", name: "Daksh", key: "u2" },
      { comment_id: "a", kind: "down", name: "Swati", key: "swati@x.com" },
      { comment_id: "b", kind: "down", name: "Raj", key: "u1" },
    ],
    "U1",
  );
  assert.deepEqual(m.get("a"), { up: ["Raj", "Daksh"], down: ["Swati"], mine: "up" });
  assert.deepEqual(m.get("b"), { up: [], down: ["Raj"], mine: "down" });
  assert.equal(groupReactions([{ comment_id: "a", kind: "up", name: "Swati", key: "Swati@X.com" }], "swati@x.com").get("a")!.mine, "up");
});

test("pressing adds, the same again takes it back, the other moves it", () => {
  const up = toggled(NO_REACTIONS, "up", "Raj");
  assert.deepEqual(up, { up: ["Raj"], down: [], mine: "up" });
  assert.deepEqual(toggled(up, "up", "Raj"), { up: [], down: [], mine: null });
  assert.deepEqual(toggled({ up: ["Daksh", "Raj"], down: [], mine: "up" }, "down", "Raj"), { up: ["Daksh"], down: ["Raj"], mine: "down" });
});

test("names who, shortened past a few", () => {
  assert.equal(whoReacted(["Raj"]), "Raj");
  assert.equal(whoReacted(["Raj", "Daksh", "Swati"]), "Raj, Daksh and Swati");
  assert.equal(whoReacted(["a", "b", "c", "d"], 2), "a, b and 2 others");
  assert.equal(whoReacted(["a", "b", "c"], 2), "a, b and 1 other");
});

test("a link's thumbs, a guest's own by their picked name, not a namesake signed in", () => {
  const list = [
    { name: "Swati Kothari", kind: "up" as const, guest: false },
    { name: "Swati Kothari", kind: "down" as const, guest: true },
  ];
  assert.deepEqual(fromLinkReactions(list, "Swati Kothari"), { up: ["Swati Kothari"], down: ["Swati Kothari"], mine: "down" });
  assert.equal(fromLinkReactions(list, null).mine, null);
  assert.deepEqual(toggledLink(list, "down", "Swati Kothari"), [list[0]]);
  assert.deepEqual(toggledLink(list, "up", "Swati Kothari"), [list[0], { name: "Swati Kothari", kind: "up", guest: true }]);
});
