import { FIGURES, type Baseline, type FigureKey, type Figures } from "../post-results.ts";

// Frank's words for a client's monthly Report (phase243): what stood out,
// what to do next, and each post's analysis. Pure, as the other prompt builders are.

// The agency's own principles, as a Paid Campaign's Principles field lists
// them (phase221).
const PRINCIPLES =
  "The Fear Factor, Ego Morphing, Transfer, The Bandwagon Effect, The Means-End Chain, The Transtheoretical Model, The Inoculation Theory, Belief Re-ranking, Elaboration Likelihood Model, The 6 Weapons of Influence, Message Organization, Examples V Statistics, Message Sideness, Repetition and Redundancy, Rhetorical Questions, Evidence, Heuristics";

const cut = (t: string | null | undefined, max: number) => {
  const s = (t ?? "").trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
};
const n = (v: number) => (Math.round(v * 10) / 10).toLocaleString("en-GB");

export interface PromptPost {
  name: string;
  date: string;
  format: string;
  caption: string | null;
  textOnImage: string | null;
  figures: Figures;
  baselines: Partial<Record<FigureKey, Baseline>>;
}

function figureLines(p: PromptPost): string[] {
  return FIGURES.filter((f) => p.figures[f.key] !== undefined).map((f) => {
    const b = p.baselines[f.key];
    return `${f.label}: ${n(p.figures[f.key]!)}${b ? ` (the average of their ${b.posts} ${b.sameFormat ? "earlier posts in this format" : "earlier posts"} is ${n(b.average)})` : ""}`;
  });
}

const HONEST = [
  "Use only the figures given. Never estimate, invent or work out a figure that isn't there, and don't mention what's missing.",
  "Small numbers prove little. Say what a figure suggests, never that it proves or confirms something, and don't claim one part of the post caused a result.",
  "Say a post did better or worse only against the average given for that figure. With no average, just report the figure.",
  'You made these posts, so write as "we", never "I", and put what could be better as what we would do next time, not as a criticism of the artwork.',
  "Write for the client: plain, warm and direct, in British English, sentence case, no exclamation marks, no ampersands, no hype. Be straight about a weak result, and say what you'd try instead.",
];
// Insights say what happened; what to do about it is What We Recommend's.
const HONEST_INSIGHTS = [
  ...HONEST.slice(0, 3),
  'You made these posts, so write as "we", never "I".',
  "Write for the client: plain, warm and direct, in British English, sentence case, no exclamation marks, no ampersands, no hype. Be straight about a weak result.",
];

export function postAnalysesPrompt(input: { clientName: string; knowledge: string | null; posts: (PromptPost & { hasImage: boolean })[] }): string {
  const { posts } = input;
  return [
    `You are a strategist at a creative agency, writing about ${posts.length === 1 ? "one social media post" : `${posts.length} social media posts, one by one,`} for a monthly report to the client, ${input.clientName}.`,
    "For each post write two or three points on what it did and why it may have landed as it did, from its idea, its artwork, its words and its figures. Each post is read on its own, so don't refer to the others or repeat a point across them.",
    "Where a post's artwork (or the thumbnail of its video) is attached, it's titled with the post's number. Never describe artwork that isn't attached.",
    `Where one of these principles truly describes how a post persuades, name it in brackets in the heading: ${PRINCIPLES}. At most two a post, and none is fine.`,
    "With no figures for a post, write only about its idea and how it's made, and don't comment on how it did.",
    ...HONEST,
    'For every post, reply with a line saying only "Post 1" (then "Post 2", and so on), and under it its points, one on each line, each as "Short heading: one or two sentences". No bullets, no markdown, nothing before or after.',
    "",
    input.knowledge ? `## About the brand\n${input.knowledge}\n` : "",
    ...posts.map((post, i) => {
      const figures = figureLines(post);
      return [
        `## Post ${i + 1}`,
        `${post.name} · ${post.format} · live ${post.date}`,
        post.caption ? `Caption: ${cut(post.caption, 1500)}` : "No caption.",
        post.textOnImage ? `Text on Image: ${cut(post.textOnImage, 500)}` : "",
        post.hasImage ? "" : "Its artwork isn't attached.",
        figures.length ? figures.join("\n") : "No figures.",
      ]
        .filter(Boolean)
        .join("\n");
    }),
  ]
    .filter((l) => l !== "")
    .join("\n");
}

// The answer above, by post: "" for any the model left out.
export function splitAnalyses(text: string, count: number): string[] {
  const out = Array.from({ length: count }, () => "");
  let at = -1;
  for (const line of text.split("\n")) {
    const m = line.match(/^[\s#*]*post\s+(\d+)[\s*:.]*$/i);
    if (m) at = Number(m[1]) - 1;
    else if (at >= 0 && at < count) out[at] += `${line}\n`;
  }
  return out.map((t) => tidyPoints(t, 4000));
}

export function recommendationsPrompt(input: {
  clientName: string;
  periodLabel: string;
  knowledge: string | null;
  followers: string | null;
  posts: PromptPost[];
  // The names of the posts that did best, best first.
  best: string[];
}): string {
  return [
    `You are a strategist at a creative agency, writing the recommendations in a report to the client, ${input.clientName}, for ${input.periodLabel}.`,
    "From the posts below and how each did, write three to five things to do next: what to make more of, what to change or stop, and one thing to try. Each should be something the agency could brief tomorrow.",
    "Rest each on the posts it comes from, by name, with the figure that suggests it.",
    ...HONEST,
    input.best.length
      ? `Also say why the posts that did best may have worked: ${input.best.map((b) => `"${b}"`).join(", ")}. One point for each, with the post's name as its heading, on what about its idea, timing or making is worth carrying forward. Don't repeat its figures: they're beside it.`
      : "",
    `Reply with ${input.best.length ? 'two parts, each under a line with only its name: "Recommendations", then "What worked"' : 'a line with only "Recommendations", and them under it'}. One point on each line, each as "Short heading: one or two sentences". No bullets, no numbering, no markdown, nothing before or after.`,
    "",
    input.knowledge ? `## About the brand\n${input.knowledge}\n` : "",
    input.followers ? `## Followers\n${input.followers}\n` : "",
    "## The posts",
    input.posts
      .map((p) => [`${p.name} · ${p.format} · live ${p.date}`, p.caption ? `Caption: ${cut(p.caption, 350)}` : "", ...figureLines(p)].filter(Boolean).join("\n"))
      .join("\n\n"),
  ]
    .filter((l) => l !== "")
    .join("\n");
}

// The start of the report (phase246): what the month added up to, what stood
// out, and how the posts answered the month's strategy. It's sent to the
// client.
export function insightsPrompt(input: {
  clientName: string;
  periodLabel: string;
  knowledge: string | null;
  facts: string[];
  posts: PromptPost[];
  // The month's strategy, filled fields only.
  plan: { label: string; value: string }[];
}): string {
  return [
    `You are a strategist at a creative agency, writing the opening of a monthly report to the client, ${input.clientName}, for ${input.periodLabel}. They may read only this part.`,
    "First, a summary of the month in two short paragraphs, 80 to 130 words in all: what we set out to do, what went out, how it did, and what it adds up to. Plain sentences, not a list, and no greeting.",
    "Then the insights: from the facts and posts below, list the three to five things most worth raising: what did best and least well and what they share, a pattern across formats, subjects or captions, how their account is growing, how much went out, and anything the client needs to act on. Most important first.",
    "Leave out what's ordinary, anything a glance at the totals already says, and any kind of point you have no facts for. Fewer good points are better than five.",
    "Say what happened and why it matters. Never say what to do next with the content (no \"next time we'd\", no \"worth trying\"): recommendations have a section of their own.",
    "Put anything they're holding up as a friendly prompt, never as blame.",
    ...HONEST_INSIGHTS,
    input.plan.length ? "Last, two or three points on how the posts answered the month's strategy below: which posts carried which part of it, by name, and plainly, any part that nothing went out for. Don't repeat the strategy back." : "",
    `Reply in ${input.plan.length ? "three parts" : "two parts"}, each under a line with only its name: "Summary", "Insights"${input.plan.length ? ', "Strategy"' : ""}. Outside the summary, one point on each line, each as "Short heading: one or two sentences". No bullets, no numbering, no markdown, nothing before or after.`,
    "",
    input.knowledge ? `## About the brand\n${input.knowledge}\n` : "",
    input.plan.length ? `## The month's strategy\n${input.plan.map((f) => `${f.label}: ${cut(f.value, 1500)}`).join("\n")}\n` : "",
    "## The facts",
    input.facts.join("\n"),
    "",
    "## The posts that went out",
    input.posts.length
      ? input.posts
          .map((p) => [`${p.name} · ${p.format} · live ${p.date}`, p.caption ? `Caption: ${cut(p.caption, 350)}` : "", ...figureLines(p)].filter(Boolean).join("\n"))
          .join("\n\n")
      : "None.",
  ]
    .filter((l) => l !== "")
    .join("\n");
}

// An answer in named parts, each under a line with only its name. With no
// such line at all, it's all the first `otherwise` part's.
export function splitParts<K extends string>(text: string, names: readonly K[], otherwise: K): Record<K, string> {
  const out = Object.fromEntries(names.map((n) => [n, ""])) as Record<K, string>;
  let at: K = otherwise;
  for (const line of text.split("\n")) {
    const said = line.replace(/[#*:]/g, "").trim().toLowerCase();
    const name = names.find((n) => n.toLowerCase() === said);
    if (name) at = name;
    else out[at] += `${line}\n`;
  }
  return out;
}

// The answer as it's kept: no fences, bullets or bold a model adds.
export function tidyPoints(text: string, max: number): string {
  return text
    .replace(/```\w*/g, "")
    .split("\n")
    .map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s+/, "").replace(/\*\*/g, "").trim())
    .filter(Boolean)
    .join("\n")
    .slice(0, max);
}
