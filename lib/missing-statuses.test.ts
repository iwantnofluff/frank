// Run with: node --experimental-strip-types --test lib/missing-statuses.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { missingStatuses, nextPosition } from "./missing-statuses.ts";

const s = (stage: number, label: string, position = 0, hides_post = false) => ({ stage, label, position, hides_post });

test("missing: none of the same name in the same stage, capitals and spaces aside", () => {
  const agency = [s(1, "Idea", 0), s(1, "In Review", 1), s(2, "Drafting"), s(4, "Cancel", 3, true)];
  const own = [s(1, " idea "), s(3, "In Review"), s(2, "Drafting")];
  assert.deepEqual(
    missingStatuses(agency, own).map((x) => [x.stage, x.label]),
    [
      [1, "In Review"],
      [4, "Cancel"],
    ],
  );
});

test("in stage order, then the agency's own order", () => {
  const agency = [s(3, "B", 1), s(1, "Z", 5), s(3, "A", 0)];
  assert.deepEqual(missingStatuses(agency, []).map((x) => x.label), ["Z", "A", "B"]);
});

test("nothing missing when the lists match", () => {
  assert.deepEqual(missingStatuses([s(1, "Idea")], [s(1, "IDEA")]), []);
});

test("added at the end of its stage", () => {
  assert.equal(nextPosition([s(1, "a", 0), s(1, "b", 4), s(2, "c", 9)], 1), 5);
  assert.equal(nextPosition([s(2, "c", 9)], 1), 0);
});
