import { test } from "node:test";
import assert from "node:assert/strict";
import { whoParts, whoText } from "./who-from.ts";

test("a person is said with their client or agency", () => {
  assert.deepEqual(whoParts({ name: "Maya Fernandes", from: "Lumen Skin" }), { name: "Maya Fernandes", rest: " from Lumen Skin" });
  assert.equal(whoText({ name: "Maya Fernandes", from: null }), "Maya Fernandes");
});

test("with no name, or logged by the team, it's the client", () => {
  assert.equal(whoText({ name: null, from: "Lumen Skin" }), "Lumen Skin");
  assert.equal(whoText({ name: null, from: null }), "The client");
  assert.equal(whoText({ name: "Raj Rana", from: "Lumen Skin", via: "via Raj Rana (WhatsApp)" }), "Lumen Skin, via Raj Rana (WhatsApp),");
});
