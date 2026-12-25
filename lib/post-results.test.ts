import { test } from "node:test";
import assert from "node:assert/strict";
import { analysisLines, baselineFor, byFormatFacts, cleanFigures, engagementRate, figuresOf, interactions, type DatedPost } from "./post-results.ts";
import { postAnalysisPrompt, recommendationsPrompt, tidyPoints, type PromptPost } from "./ai/build-report-prompts.ts";

const post = (id: string, day: number, format: string, likes?: number): DatedPost => ({ id, at: new Date(2026, 11, day), format, figures: likes === undefined ? {} : { likes } });

test("only known figures are kept, whole and in range", () => {
  assert.deepEqual(cleanFigures({ likes: 12.4, views: -1, reach: "9", followers_pct: 80.84, made_up: 3 }), { likes: 12, followers_pct: 80.8 });
  assert.deepEqual(cleanFigures({ followers_pct: 101 }), {});
  assert.deepEqual(cleanFigures(null), {});
});

test("Instagram's own figure wins over one typed in", () => {
  assert.deepEqual(figuresOf({ typed: { likes: 5, views: 688 }, read: { likes: 17 } }), { likes: 17, views: 688 });
});

test("interactions add what's known; the rate waits for every part of it", () => {
  assert.equal(interactions({}), null);
  assert.equal(interactions({ likes: 17, saves: 1 }), 18);
  assert.equal(engagementRate({ likes: 17, comments: 0, saves: 1, reach: 333 }), null);
  assert.equal(engagementRate({ likes: 17, comments: 0, saves: 1, shares: 0, reach: 360 }), 0.05);
});

test("a post is set against earlier posts of its own format, else all, else nothing", () => {
  const all = [post("a", 1, "reel", 10), post("b", 2, "reel", 20), post("c", 3, "feed", 90), post("d", 4, "reel", 30), post("x", 10, "reel", 99), post("later", 20, "reel", 500)];
  assert.deepEqual(baselineFor(all[4], all, "likes"), { average: 20, posts: 3, sameFormat: true });
  assert.deepEqual(baselineFor(post("y", 10, "feed", 1), all.slice(0, 4), "likes"), { average: 37.5, posts: 4, sameFormat: false });
  assert.equal(baselineFor(post("y", 3, "feed", 1), all, "likes"), null);
  assert.equal(baselineFor(all[4], all, "views"), null);
});

test("a point's heading is what's before its colon, and a model's marks go", () => {
  assert.deepEqual(analysisLines("- **Steady hands (Ego Morphing):** It kept followers.\n\nNo heading here."), [
    { head: "Steady hands (Ego Morphing)", body: "It kept followers." },
    { head: null, body: "No heading here." },
  ]);
  assert.equal(tidyPoints("```\n1. **One:** a\n- Two: b\n```", 100), "One: a\nTwo: b");
});

test("the prompts carry the figures given, with their averages, and nothing for those missing", () => {
  const p: PromptPost = { name: "Rain", date: "31 July 2026", format: "Instagram Reel", caption: "Tea.", textOnImage: null, figures: { likes: 17 }, baselines: { likes: { average: 24.33, posts: 4, sameFormat: true } } };
  const one = postAnalysisPrompt({ clientName: "ITO EN", knowledge: null, post: p, hasImage: false });
  assert.match(one, /Likes: 17 \(the average of their 4 earlier posts in this format is 24\.3\)/);
  assert.doesNotMatch(one, /Views:/);
  assert.match(one, /artwork isn't attached/);
  assert.match(postAnalysisPrompt({ clientName: "X", knowledge: null, post: { ...p, figures: {} }, hasImage: true }), /None yet/);
  assert.match(recommendationsPrompt({ clientName: "X", periodLabel: "July", knowledge: null, followers: null, posts: [p] }), /Rain · Instagram Reel/);
});

test("formats are compared only with two posts or more", () => {
  assert.deepEqual(byFormatFacts([post("a", 1, "reel", 10), post("b", 2, "reel", 25), post("c", 3, "feed", 90)], (f) => f ?? "Post"), ["reel: 2 posts, averaging 17.5 likes."]);
});
