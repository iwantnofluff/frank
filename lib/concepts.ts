// The concept generator (phase176, its build brief): concepts for a
// client's brand, built through a visible chain (feature → WIIFM → bucket →
// lever → funnel stage → format → concept), in three steps: plan the slots,
// write them, and a critic pass. Never invents a claim: a statistic,
// superlative or result only from the client's Proof Bank.

export const CONCEPT_PLATFORMS = [
  { key: "instagram", label: "Instagram", formats: ["ig_feed", "ig_carousel", "ig_reel", "ig_story_static", "ig_story_video", "ig_series_static", "ig_series_mixed"] },
  { key: "facebook", label: "Facebook", formats: ["fb_feed", "fb_carousel", "fb_video_carousel", "fb_reel", "fb_story_static", "fb_story_video", "fb_series_static", "fb_series_mixed"] },
  { key: "linkedin", label: "LinkedIn", formats: ["li_image", "li_doc", "li_video", "li_text"] },
  { key: "youtube", label: "YouTube", formats: ["yt_short", "yt_video"] },
  { key: "pinterest", label: "Pinterest", formats: ["pin_abstract_static", "pin_model_static", "pin_product_static", "pin_model_video", "pin_product_video", "pin_mix_video", "pin_mix_static"] },
] as const;
export type ConceptPlatform = (typeof CONCEPT_PLATFORMS)[number]["key"];

export const FUNNEL_STAGES = ["awareness", "consideration", "decision", "retention"] as const;
export type FunnelStage = (typeof FUNNEL_STAGES)[number];

export const MAX_CONCEPTS = 31;
// Slots written in one call; batches run side by side.
export const WRITE_BATCH = 4;

export interface ConceptContext {
  clientName: string;
  // "November 2026", or "Friday 5 December 2026".
  when: string;
  // The days a concept may fall on (YYYY-MM-DD): the month's, or the date.
  days: string[];
  platforms: { key: string; label: string; formats: { id: string; label: string }[] }[];
  // Discovery, by area, not Proof Bank or the Rules (below); no note
  // still reading Pending.
  knowledge: { section: string; title: string; body: string }[];
  proof: { id: string; claim: string; source: string }[];
  rules: string[];
  houseStyle: string;
  writingRules: string[];
  levers: { id: string; name: string; framework: string; definition: string; applications?: string | null; examples?: string | null }[];
  strategy: string | null;
  // Already planned in Frank on these days.
  planned: { date: string; name: string }[];
  approvedPosts: { name: string; text: string }[];
  clientFeedback: { post: string; body: string }[];
  idea: string | null;
  // Something to build on (phase193): Frank's note, written when planning,
  // of what the request's uploads and the client's Knowledge files show
  // and what matters in them. Every later step reads it, not the files.
  reference?: string | null;
  // The team's recent verdicts on this client's concepts (phase178): lean
  // towards what was liked or added, away from what was disliked.
  teamFeedback?: { title: string; verdict: string; tags: string[]; note: string | null; levers: string }[];
}

// The reason tags offered on a concept card (the brief): after a thumbs
// down, and after a thumbs up.
export const DOWN_TAGS = [
  "Off-brand tone",
  "Wrong product or feature",
  "Weak hook",
  "Wrong format",
  "Doesn't fit the date",
  "Claim issue",
  "Too similar to past posts",
  "Too similar to a reference",
  "Other",
] as const;
export const UP_TAGS = ["Great hook", "Right tone", "Strong idea", "Good use of date"] as const;

export interface PlanSlot {
  // A short name for the idea (phase179: shown before it's written up).
  title?: string;
  date: string;
  time: string;
  platform: string;
  format: string;
  feature: string;
  wiifm: string;
  bucket: string;
  levers: string[];
  funnel: string;
  dateHook: string | null;
  angle: string;
}

export interface PlanDate {
  name: string;
  date: string;
  why: string;
  use: boolean;
}

export interface WrittenConcept {
  title: string;
  visualConcept: string;
  textOnImage: string[];
  copy: string[];
  approachNotes: string;
  claims: { claim: string; source: string }[];
}

export interface CriticResult {
  score: number;
  verdict: "keep" | "rework";
  reasoning: string;
  notes: Record<string, string>;
  flags: string[];
}

const cut = (t: string, max: number) => {
  const s = t.replace(/\s+\n/g, "\n").trim();
  return s.length > max ? `${s.slice(0, max)}…` : s;
};

// Everything every step shares, so the brand is read the same way each time.
export function brandBlock(c: ConceptContext): string {
  const bySection = new Map<string, string[]>();
  for (const k of c.knowledge) {
    const line = `${k.title ? `${k.title}: ` : ""}${cut(k.body, 1200)}`;
    bySection.set(k.section, [...(bySection.get(k.section) ?? []), line]);
  }
  return [
    `## The brand: ${c.clientName}`,
    ...[...bySection.entries()].map(([section, lines]) => `### ${section}\n${lines.map((l) => `- ${l}`).join("\n")}`),
    "",
    "## Proof Bank (the only claims allowed; cite the id)",
    c.proof.length ? c.proof.map((p) => `- ${p.id}: ${p.claim} (source: ${cut(p.source, 300)})`).join("\n") : "None. Make no statistic, superlative or result claims at all.",
    "",
    "## The client's Rules: language, copy and creative (never break these)",
    c.rules.length ? c.rules.map((r) => `- ${cut(r, 800)}`).join("\n") : "None recorded.",
    "",
    "## House style (the brand's own voice above wins where they differ)",
    c.houseStyle,
    ...(c.writingRules.length ? ["", "## Writing rules", ...c.writingRules.map((r) => `- ${r}`)] : []),
    "",
    `## Strategy for ${c.when}`,
    c.strategy ?? "None written.",
    ...(c.approvedPosts.length
      ? ["", "## Posts the client approved (their voice; never reuse their hooks or lines)", ...c.approvedPosts.map((p) => `- "${p.name}": ${cut(p.text, 400)}`)]
      : []),
    ...(c.clientFeedback.length
      ? ["", "## What the client has asked for in comments", ...c.clientFeedback.map((f) => `- On "${f.post}": ${cut(f.body, 300)}`)]
      : []),
    ...(c.reference
      ? [
          "",
          "## What the account manager gave you to build on (your own note of the files, made when planning)",
          "Build the concepts around what these show and match their look (subject, colour, type, mood), unless the rough idea says to do otherwise, such as to improve on a competitor's ad. Facts here from the client's files are the brand's own; claims still need the Proof Bank.",
          cut(c.reference, 4000),
        ]
      : []),
    ...(c.teamFeedback?.length
      ? [
          "",
          "## The agency team's verdicts on earlier concepts for this brand (lean towards what they liked or added, away from what they disliked)",
          ...c.teamFeedback.map(
            (f) =>
              `- "${cut(f.title, 120)}"${f.levers ? ` (${f.levers})` : ""}: ${f.verdict}${f.tags.length ? `, ${f.tags.join(", ")}` : ""}${f.note ? `. Note: ${cut(f.note, 300)}` : ""}`,
          ),
        ]
      : []),
  ].join("\n");
}

const platformsBlock = (c: ConceptContext) =>
  c.platforms.map((p) => `- ${p.key} (${p.label}): formats ${p.formats.map((f) => `${f.id} (${f.label})`).join(", ")}`).join("\n");

// Step 1: the slots, one a concept, chosen through the chain.
export function planPrompt(
  c: ConceptContext,
  quantity: number,
  // More Ideas (phase179): ideas already in this set, and those dismissed
  // with their reasons; new ones must differ from both.
  avoid?: { kept: string[]; dismissed: string[] },
  // Files attached to this call (phase193): the request's uploads, then the
  // client's Knowledge files, by name. Frank notes what matters in them.
  files?: { uploads: string[]; knowledge: string[] },
): string {
  const attached = !!files && files.uploads.length + files.knowledge.length > 0;
  return [
    "You are a senior social strategist at an agency, planning post concepts for a client brand, aimed at visibility and awareness.",
    `Plan exactly ${quantity} concept slot${quantity === 1 ? "" : "s"} for ${c.when}.`,
    c.idea ? `The account manager's rough idea, to build every slot around: ${c.idea}` : "",
    "",
    "For each slot choose, in order: the feature (by the brand's prioritised features, most important most often), the WIIFM (what the customer gets from it), a content bucket, one primary lever and at most one supporting lever (from the levers below, by name), the funnel stage (awareness, consideration, decision or retention), any date or season hook, then the platform and format.",
    "Spread the month: across features, buckets, funnel stages and formats, so no one message dominates. Put a date-led slot on its date, or a few days before it for an offer; fill the rest with evergreen slots. Don't use a day already planned unless there's no other.",
    "Consider the dates and seasonal moments in this period that could matter to this brand (from its industry dates, its strategy's key dates, and widely known festivals, national and awareness days in its markets). Say why each might fit, and whether to use it. Not every festival fits every brand: skip any that don't. For religious or solemn days, plan a respectful post, never a hard sell.",
    "Suggest a posting time per slot (HH:MM, 24-hour), a sensible default for the platform.",
    "Give each slot a short title (three to six words) and its idea in one or two plain sentences: what the post is and why it works for the reader. The account manager decides from these which to write up, so make each idea clear on its own.",
    ...(avoid
      ? [
          "",
          "These ideas are already in this set; don't repeat them:",
          ...avoid.kept.map((k) => `- ${k}`),
          ...(avoid.dismissed.length
            ? ["The account manager dismissed these; avoid what made them wrong:", ...avoid.dismissed.map((d) => `- ${d}`)]
            : []),
        ]
      : []),
    "",
    "## Platforms and formats",
    platformsBlock(c),
    "",
    "## Levers",
    c.levers.map((l) => leverLine(l)).join("\n") || "None.",
    "",
    `## Days available: ${c.days[0]} to ${c.days[c.days.length - 1]}`,
    c.planned.length ? `Already planned: ${c.planned.map((p) => `${p.date} "${p.name}"`).join("; ")}` : "Nothing planned yet.",
    "",
    brandBlock(c),
    "",
    ...(attached
      ? [
          "",
          "## Files attached",
          ...(files!.uploads.length
            ? [
                `The account manager uploaded these to build on: ${files!.uploads.join(", ")}. Build every slot around what they show and match their look (subject, colour, type, mood), unless the rough idea says to do otherwise, such as to improve on a competitor's ad.`,
              ]
            : []),
          ...(files!.knowledge.length
            ? [`From the client's Knowledge: ${files!.knowledge.join(", ")}. Use what's relevant to this period and these platforms.`]
            : []),
          "Then write referenceNote: plain sentences, at most 150 words, that a copywriter who can't see the files needs to write these concepts. What each upload shows (subject, colours, type, mood, any words on it), what to keep from it, and the facts from the Knowledge files that matter here.",
        ]
      : []),
    "Reply with one JSON object and nothing else:",
    `{${attached ? '"referenceNote":"",' : ""}"dates":[{"name":"","date":"YYYY-MM-DD","why":"","use":true}],"slots":[{"title":"","date":"YYYY-MM-DD","time":"HH:MM","platform":"instagram","format":"ig_reel","feature":"","wiifm":"","bucket":"","levers":["primary","supporting"],"funnel":"awareness","dateHook":null,"angle":"the idea in one or two sentences"}]}`,
  ]
    .filter((l) => l !== "")
    .join("\n");
}

// A lever as the agency wrote it, to its own limits (the first 200
// characters of what it is were all that was read until 28 Dec 2026).
function leverLine(l: ConceptContext["levers"][number], examples = false): string {
  return `- ${l.name} (${l.framework}): ${cut(l.definition, 2000)}${l.applications ? ` How marketing uses it: ${cut(l.applications, 1000)}` : ""}${examples && l.examples ? ` Examples: ${cut(l.examples, 1000)}` : ""}`;
}

// The slots' own levers in full, for writing them.
function chosenLevers(c: ConceptContext, slots: PlanSlot[]): string[] {
  const names = new Set(slots.flatMap((s) => s.levers.map((n) => n.toLowerCase())));
  const chosen = c.levers.filter((l) => names.has(l.name.toLowerCase()));
  if (!chosen.length) return [];
  return [
    "## The slots' levers",
    "Build each concept on its slot's levers: the first is the main one. Show the lever through the idea; never name it to the reader. The examples show how it works: don't copy them, and take no facts from them.",
    ...chosen.map((l) => leverLine(l, true)),
    "",
  ];
}

// Step 2: the concepts, written for their slots.
export function writePrompt(c: ConceptContext, slots: PlanSlot[], rework?: { previous: string; feedback: string }): string {
  return [
    "You are a senior copywriter at an agency, writing post concepts for a client brand from a strategist's plan.",
    ...(rework
      ? [
          "This is a replacement for a concept the account manager wasn't happy with. Write a fresh concept for the same slot that answers their feedback; don't repeat the previous concept's idea or lines.",
          `Previous concept: ${cut(rework.previous, 1500)}`,
          `Their feedback: ${cut(rework.feedback, 1000)}`,
        ]
      : []),
    "For each slot write: a short title; the visual concept (a clear description a designer can work from; for a carousel or stories, the overall direction first, then each slide on its own line starting 'Slide 1.', 'Slide 2.' and so on); three Text on Image options and three caption options, each leading with the WIIFM (the benefit to the customer, early); and approach notes explaining the WIIFM approach in two or three sentences.",
    "Never invent a claim. Any statistic, superlative or result must come from the Proof Bank, with its id as the source; list each one under claims. If there's no proof for it, don't say it.",
    "Follow the client's Rules and the brand's voice; then the house style. Never copy another brand's copy, visuals or characters.",
    "",
    "## Slots",
    slots
      .map(
        (s, i) =>
          `${i + 1}. ${s.date} ${s.time} · ${s.platform} · ${s.format} · feature: ${s.feature} · WIIFM: ${s.wiifm} · bucket: ${s.bucket} · levers: ${s.levers.join(", ")} · funnel: ${s.funnel}${s.dateHook ? ` · date hook: ${s.dateHook}` : ""} · idea: ${s.angle}`,
      )
      .join("\n"),
    "",
    ...chosenLevers(c, slots),
    brandBlock(c),
    "",
    `Reply with one JSON object and nothing else, with exactly ${slots.length} concepts in the slots' order:`,
    '{"concepts":[{"title":"","visualConcept":"","textOnImage":["","",""],"copy":["","",""],"approachNotes":"","claims":[{"claim":"","source":"P1"}]}]}',
    "Plain text in every value: no markdown.",
  ].join("\n");
}

// Step 3: the critic, scoring each concept before it's shown.
export function criticPrompt(c: ConceptContext, concepts: { slot: PlanSlot; concept: WrittenConcept }[]): string {
  return [
    "You are the agency's toughest editor, scoring post concepts before the account manager sees them.",
    "Score each from 1 to 10 against: WIIFM (is the benefit to the customer clear in the opening line?), voice (does it match the brand's voice, the approved posts and the house style?), claims (does every statistic, superlative or result trace to the Proof Bank? list any that don't under flags), the client's Rules (any broken? flag it), freshness (too close to an approved post, or to another concept here?), platform fit (format, length, frame) and date fit (if it uses a date, is it relevant and appropriate?).",
    "Verdict \"rework\" for a score under 6, or any untraceable claim or broken rule; otherwise \"keep\". Reasoning: one or two plain sentences.",
    "",
    "## Concepts",
    concepts
      .map(
        ({ slot, concept }, i) =>
          `${i + 1}. ${slot.date} · ${slot.platform} · ${slot.format} · ${slot.dateHook ?? "no date hook"}\nTitle: ${concept.title}\nVisual: ${cut(concept.visualConcept, 600)}\nText on Image: ${concept.textOnImage.join(" | ")}\nCaptions: ${concept.copy.map((t) => cut(t, 500)).join(" | ")}\nClaims: ${concept.claims.map((cl) => `${cl.claim} (${cl.source})`).join("; ") || "none"}`,
      )
      .join("\n\n"),
    "",
    brandBlock(c),
    "",
    `Reply with one JSON object and nothing else, with exactly ${concepts.length} results in order:`,
    '{"results":[{"score":7,"verdict":"keep","reasoning":"","notes":{"wiifm":"","voice":"","claims":"","freshness":"","platform":"","date":""},"flags":[]}]}',
  ].join("\n");
}

// The JSON object in an answer, read leniently (a fence, words around it).
function jsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
}
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const strs = (v: unknown, max: number) => (Array.isArray(v) ? v.map(str).filter(Boolean).slice(0, max) : []);

export function parsePlan(text: string, c: ConceptContext): { slots: PlanSlot[]; dates: PlanDate[]; referenceNote: string | null } | null {
  const raw = jsonObject(text);
  if (!raw || !Array.isArray(raw.slots)) return null;
  const formats = new Map(c.platforms.flatMap((p) => p.formats.map((f) => [f.id, p.key] as const)));
  const first = c.platforms[0];
  const slots = (raw.slots as Record<string, unknown>[]).map((s) => {
    const format = formats.has(str(s.format)) ? str(s.format) : first.formats[0].id;
    // A day outside what was asked for moves to the nearest one inside.
    const day = str(s.date);
    const date = c.days.includes(day) ? day : day < c.days[0] ? c.days[0] : c.days[c.days.length - 1];
    const time = /^\d{2}:\d{2}$/.test(str(s.time)) ? str(s.time) : "10:00";
    const funnel = (FUNNEL_STAGES as readonly string[]).includes(str(s.funnel)) ? str(s.funnel) : "awareness";
    return {
      title: str(s.title) || str(s.angle).split(/[.:]/)[0].slice(0, 60) || "Untitled idea",
      date,
      time,
      platform: formats.get(format)!,
      format,
      feature: str(s.feature),
      wiifm: str(s.wiifm),
      bucket: str(s.bucket),
      levers: strs(s.levers, 2),
      funnel,
      dateHook: str(s.dateHook) || null,
      angle: str(s.angle),
    };
  });
  const dates = Array.isArray(raw.dates)
    ? (raw.dates as Record<string, unknown>[])
        .map((d) => ({ name: str(d.name), date: str(d.date), why: str(d.why), use: d.use !== false }))
        .filter((d) => d.name)
    : [];
  return { slots, dates, referenceNote: str(raw.referenceNote).slice(0, 4000) || null };
}

export function parseWritten(text: string, count: number): WrittenConcept[] | null {
  const raw = jsonObject(text);
  if (!raw || !Array.isArray(raw.concepts)) return null;
  const list = (raw.concepts as Record<string, unknown>[]).slice(0, count).map((w) => ({
    title: str(w.title) || "Untitled concept",
    visualConcept: str(w.visualConcept),
    textOnImage: strs(w.textOnImage, 3),
    copy: strs(w.copy, 3),
    approachNotes: str(w.approachNotes),
    claims: Array.isArray(w.claims)
      ? (w.claims as Record<string, unknown>[]).map((cl) => ({ claim: str(cl.claim), source: str(cl.source) })).filter((cl) => cl.claim)
      : [],
  }));
  return list.length === count ? list : null;
}

export function parseCritic(text: string, count: number): CriticResult[] | null {
  const raw = jsonObject(text);
  if (!raw || !Array.isArray(raw.results)) return null;
  const list = (raw.results as Record<string, unknown>[]).slice(0, count).map((r) => {
    const score = Math.max(1, Math.min(10, Math.round(Number(r.score) || 0)));
    const notes = r.notes && typeof r.notes === "object" ? (r.notes as Record<string, unknown>) : {};
    return {
      score,
      verdict: r.verdict === "rework" || score < 6 ? ("rework" as const) : ("keep" as const),
      reasoning: str(r.reasoning),
      notes: Object.fromEntries(Object.entries(notes).map(([k, v]) => [k, str(v)]).filter(([, v]) => v)),
      flags: strs(r.flags, 6),
    };
  });
  return list.length === count ? list : null;
}

// A claim's source that isn't in the Proof Bank: the critic's check, made
// again here so an invented source can't slip through.
export function untraceable(claims: { claim: string; source: string }[], proofIds: string[]): string[] {
  return claims.filter((cl) => !proofIds.includes(cl.source.trim().toUpperCase())).map((cl) => cl.claim);
}

// The days of a month (YYYY-MM-01), as YYYY-MM-DD.
export function monthDays(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${month.slice(0, 8)}${String(i + 1).padStart(2, "0")}`);
}
