// Run with: node --experimental-strip-types --test lib/ai/workspace-facts.test.ts
// (or `npm run test:unit`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWorkspaceFacts, keepKnownLinks, localTime, pickDetailPosts, type FactsInput } from "./workspace-facts.ts";

const now = new Date("2026-12-07T15:15:00Z"); // 20:45 in Kolkata

function input(over: Partial<FactsInput> = {}): FactsInput {
  return {
    clients: [{ id: "c1", name: "No Fluff", industry: "Agency", created_at: "2026-01-02T05:00:00Z", archived_at: null }],
    projects: [
      {
        id: "p1",
        client_id: "c1",
        name: "Social Planner",
        delivery: "scheduled",
        type: "Social Media",
        due_on: null,
        folder_id: "f1",
        created_at: "2026-02-01T05:00:00Z",
        archived_at: null,
      },
    ],
    folders: [{ id: "f1", name: "Spring" }],
    statuses: [{ id: "s1", label: "On Hold" }],
    posts: [
      {
        id: "k1",
        project_id: "p1",
        name: "Launch | teaser",
        format: "ig_feed",
        formats: ["ig_feed", "ig_story"],
        stage: 4,
        status_id: null,
        scheduled_at: "2026-12-10T04:30:00Z",
        due_on: null,
        publish_on: null,
        created_at: "2026-12-07T04:00:00Z",
        approved_at: null,
        archived_at: null,
        lead_user_id: "u1",
        team_user_ids: ["u1", "u2"],
        created_by: "u2",
      },
      {
        id: "k2",
        project_id: "p1",
        name: "Old post",
        format: "ig_reel",
        formats: null,
        stage: 3,
        status_id: "s1",
        scheduled_at: "2026-12-01T04:30:00Z",
        due_on: null,
        publish_on: null,
        created_at: "2026-11-20T04:00:00Z",
        approved_at: null,
        archived_at: null,
      },
    ],
    versions: [
      { creative_id: "k1", created_at: "2026-12-07T05:00:00Z" },
      { creative_id: "k1", created_at: "2026-12-07T09:00:00Z" },
    ],
    comments: [
      { creative_id: "k1", resolved_at: null, author_id: "u3", body: "Make the logo | bigger", created_at: "2026-12-07T06:00:00Z", visibility: "public" },
      { creative_id: "k1", resolved_at: "2026-12-07T10:00:00Z", author_id: "u1", body: "Done", created_at: "2026-12-07T08:00:00Z", parent_id: "x", visibility: "private" },
      { creative_id: "k1", resolved_at: null, guest_name: "Priya", body: "Love it", created_at: "2026-12-07T09:00:00Z" },
    ],
    people: [
      { id: "u1", name: "Asha", side: "team" },
      { id: "u2", name: "Ben", side: "team" },
      { id: "u3", name: "Cara", side: "client" },
    ],
    postsLeftOut: 0,
    ...over,
  };
}

test("localTime — the asker's own clock, to the minute", () => {
  assert.equal(localTime("2026-12-07T15:15:00Z", "Asia/Kolkata"), "2026-12-07 20:45");
  assert.equal(localTime("2026-12-07T23:30:00Z", "Asia/Kolkata"), "2026-12-08 05:00");
});

test("buildWorkspaceFacts — now, in their zone, then clients and projects with names", () => {
  const f = buildWorkspaceFacts(input(), now, "Asia/Kolkata");
  assert.match(f, /^Now: 2026-12-07 20:45, Monday \(Asia\/Kolkata\)/);
  assert.match(f, /\nc1\|No Fluff\|Agency\|2026-01-02 10:30\|active\n/);
  assert.match(f, /\np1\|No Fluff\|Social Planner\|Content Planner\|Social Media\|-\|Spring\|2026-02-01 10:30\|active\n/);
});

test("buildWorkspaceFacts — a post's stage, formats, people, versions and comments counted", () => {
  const f = buildWorkspaceFacts(input(), now, "Asia/Kolkata");
  // Its own "|" kept out of the row; both formats by name.
  assert.match(
    f,
    /\nk1\|No Fluff\|Social Planner\|Launch teaser\|Instagram Post, Instagram Story\|Client Review\|-\|2026-12-10 10:00\|-\|2026-12-07 09:30\|Ben\|Asha\|Asha, Ben\|-\|2\|2026-12-07 14:30\|0\|2\|1\|0\|-\n/,
  );
});

test("buildWorkspaceFacts — a comment closed without being done, counted apart, with why", () => {
  const base = input();
  const comments = [{ ...base.comments[0], resolved_at: "2026-12-07T10:00:00Z", closed: true, closed_reason: "Brand guide" }];
  const f = buildWorkspaceFacts({ ...base, comments }, now, "Asia/Kolkata", ["k1"]);
  assert.match(f, /\nk1\|.*\|0\|0\|0\|1\|-\n/);
  assert.match(f, /closed without doing it: Brand guide/);
});

test("buildWorkspaceFacts — a status by name, and a date passed flagged as a missed deadline", () => {
  const f = buildWorkspaceFacts(input(), now, "Asia/Kolkata");
  assert.match(f, /\nk2\|No Fluff\|Social Planner\|Old post\|Instagram Reel\|Internal Review\|On Hold\|2026-12-01 10:00\|.*\|0\|-\|0\|0\|0\|0\|missed deadline$/m);
});

test("buildWorkspaceFacts — says when older posts were left out", () => {
  assert.doesNotMatch(buildWorkspaceFacts(input(), now, "UTC"), /left out/);
  assert.match(buildWorkspaceFacts(input({ postsLeftOut: 40 }), now, "UTC"), /Only the newest 2 posts are listed: 40 older ones are left out/);
});

test("keepKnownLinks — links to rows it was given kept, any other made plain words", () => {
  const text = "[No Fluff](/clients/c1), [Ghost](/clients/zz), [Social Planner](/projects/p1), [Launch](/creatives/k1), [Made up](/creatives/k9), [Team](/settings/team/users)";
  assert.equal(
    keepKnownLinks(text, input()),
    "[No Fluff](/clients/c1), Ghost, [Social Planner](/projects/p1), [Launch](/creatives/k1), Made up, [Team](/settings/team/users)",
  );
});

test("pickDetailPosts — the posts a question names, else the most recently active", () => {
  // k1's last comment is today; k2 has nothing since November.
  assert.deepEqual(pickDetailPosts(input(), "what did the client say?"), ["k1", "k2"]);
  assert.deepEqual(pickDetailPosts(input(), "What's the caption on Old post?"), ["k2"]);
  // A client or project named: all of its posts.
  assert.deepEqual(pickDetailPosts(input(), "Summarise feedback on No Fluff"), ["k1", "k2"]);
  // Within the budget, but never none.
  assert.deepEqual(pickDetailPosts(input(), "anything", 10), ["k1"]);
});

test("buildWorkspaceFacts — captions and comments word for word, who said it and where it stands", () => {
  const f = buildWorkspaceFacts(
    input({ copy: { k1: { version_no: 3, fields: { caption: "Our new\nrange is here", alt: "" }, slide_text: ["Slide one"] } } }),
    now,
    "Asia/Kolkata",
    ["k1"],
  );
  assert.match(f, /CAPTIONS AND COMMENTS, word for word, for 1 of the posts/);
  assert.match(f, /# Launch \| teaser \(k1\)\ncaption \(copy version 3\): Our new range is here\nslide text: 1\. Slide one\n/);
  assert.match(f, /- 2026-12-07 11:30 Cara \(client\) \[open\]: Make the logo \| bigger/);
  assert.match(f, /- 2026-12-07 13:30 Asha \(team\) \[reply, private, done\]: Done/);
  assert.match(f, /- 2026-12-07 14:30 Priya \(client, on a review link\) \[open\]: Love it/);
  assert.doesNotMatch(f, /Old post \(k2\)/);
});

test("buildWorkspaceFacts — Analytics' figures for Owners and Admins only", () => {
  assert.match(buildWorkspaceFacts(input(), now, "UTC"), /ANALYTICS: not given to this person/);
  const f = buildWorkspaceFacts(
    input({
      events: [
        { creativeId: "k1", fromStage: null, toStage: 1, exception: null, at: "2026-12-07T04:00:00Z" },
        { creativeId: "k1", fromStage: 3, toStage: 4, exception: null, at: "2026-12-07T05:00:00Z" },
      ],
    }),
    now,
    "UTC",
  );
  assert.match(f, /ANALYTICS, as Frank's Analytics page works it out/);
  assert.match(f, /Whole workspace: 2 posts, 0 approved\./);
  assert.match(f, /By client \(name\|posts.*\)\nNo Fluff\|2\|0\|/);
  assert.match(f, /By person, its lead or else whoever made it .*\nAsha\|1\|/);
});
