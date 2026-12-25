import { test } from "node:test";
import assert from "node:assert/strict";
import { analysisLines, baselineFor, byFormatFacts, cleanFigures, engagementRate, interactions, totalsOf, type DatedPost } from "./post-results.ts";
import { postAnalysesPrompt, recommendationsPrompt, splitAnalyses, tidyPoints, type PromptPost, splitParts } from "./ai/build-report-prompts.ts";

const post = (id: string, day: number, format: string, likes?: number): DatedPost => ({ id, at: new Date(2026, 11, day), format, figures: likes === undefined ? {} : { likes } });

test("only known figures are kept, whole and in range", () => {
  assert.deepEqual(cleanFigures({ likes: 12.4, views: -1, reach: "9", made_up: 3 }), { likes: 12 });
  assert.deepEqual(cleanFigures(null), {});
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
  const one = postAnalysesPrompt({ clientName: "ITO EN", knowledge: null, posts: [{ ...p, hasImage: false }, { ...p, name: "Shine", figures: {}, hasImage: true }] });
  assert.match(one, /Likes: 17 \(the average of their 4 earlier posts in this format is 24\.3\)/);
  assert.doesNotMatch(one, /Views:/);
  const [, rain, shine] = one.split(/## Post \d\n/);
  assert.match(rain, /^Rain[\s\S]*Its artwork isn't attached/);
  assert.match(shine, /^Shine[\s\S]*No figures\.$/);
  assert.doesNotMatch(shine, /isn't attached/);
  assert.match(recommendationsPrompt({ clientName: "X", periodLabel: "July", knowledge: null, followers: null, best: [], posts: [p] }), /Rain · Instagram Reel/);
});

test("an answer on several posts is each one's own, whatever its marks, and a missing one is empty", () => {
  const text = "Post 1\nOne: a.\n\n**Post 3:**\n- Three: c.\n- More: d.\n## Post 9\nLost: x.";
  assert.deepEqual(splitAnalyses(text, 3), ["One: a.", "", "Three: c.\nMore: d."]);
  assert.deepEqual(splitAnalyses("", 2), ["", ""]);
});

test("formats are compared only with two posts or more", () => {
  assert.deepEqual(byFormatFacts([post("a", 1, "reel", 10), post("b", 2, "reel", 25), post("c", 3, "feed", 90)], (f) => f ?? "Post"), ["reel: 2 posts, averaging 17.5 likes."]);
});

test("a month's totals add up what's known, and say nothing of what isn't", () => {
  const t = totalsOf([{ likes: 10, comments: 2 }, {}, { likes: 20, comments: 0, saves: 3, shares: 1, reach: 240 }]);
  assert.deepEqual(t.figures, { likes: 30, comments: 2, saves: 3, shares: 1, reach: 240 });
  assert.deepEqual([t.posts, t.interactions, t.average, t.rate], [2, 36, 18, 0.1]);
  assert.deepEqual(totalsOf([{}]), { posts: 0, figures: {}, interactions: null, average: null, rate: null });
});

test("an answer in parts is taken apart by its headings, and one with none is all the first kind", () => {
  const names = ["Summary", "Insights", "Strategy"] as const;
  assert.deepEqual(splitParts("**Summary**\nA month.\n## Insights:\nOne: Two.", names, "Insights"), { Summary: "A month.\n", Insights: "One: Two.\n", Strategy: "" });
  assert.equal(splitParts("One: Two.", names, "Insights").Insights, "One: Two.\n");
});
