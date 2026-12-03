// Run with: node --experimental-strip-types --test lib/project-statuses.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { postStatusText, statusOptions } from "./project-statuses.ts";

test("a stage's statuses are lettered in order, numbered by stage", () => {
  const list = [
    { id: "p1", stage: 2, label: "In Progress (Content)" },
    { id: "i1", stage: 3, label: "Internal QC (Copy)" },
    { id: "i2", stage: 3, label: "Internal QC (Creative)" },
    { id: "i3", stage: 3, label: "Hold" },
  ];
  assert.deepEqual(statusOptions(list, 3).map((o) => o.text), ["3a. Internal QC (Copy)", "3b. Internal QC (Creative)", "3c. Hold"]);
  assert.deepEqual(statusOptions(list, 2).map((o) => o.code), ["2a"]);
  assert.deepEqual(statusOptions(undefined, 3), []);
});

test("postStatusText — its status where it has one, else its stage, or the exception", () => {
  const statuses = [
    { id: "a", stage: 3, label: "Internal QC (Copy)" },
    { id: "b", stage: 3, label: "Internal QC (Creative)" },
  ];
  assert.equal(postStatusText({ stage: 3, status_id: "b", exception: null }, statuses, "scheduled"), "3b. Internal QC (Creative)");
  assert.equal(postStatusText({ stage: 2, status_id: null, exception: null }, statuses, "scheduled"), "2. In Production");
  assert.equal(postStatusText({ stage: 3, status_id: "b", exception: null }, undefined, "scheduled"), "3. Internal Review");
  assert.equal(postStatusText({ stage: 4, status_id: null, exception: "changes_requested" }, statuses, "scheduled"), "Changes Requested");
});
