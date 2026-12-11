// "Write with Claude" (phase52): a conversation about one post's copy.
// Pure and unit-testable: the route gathers the context and history; this
// turns them into one prompt and reads the drafts back out of the reply.

export interface CopyChatField {
  key: string;
  label: string;
}

export interface CopyChatContext {
  postName: string;
  concept: string | null;
  approachNotes: string[];
  formatLabel: string;
  // Each chosen format's direction, already named when there are several.
  formatDirection: string | null;
  agencyNotes: { title: string; body: string }[];
  clientNotes: { title: string; body: string }[];
  // Knowledge files sent alongside (PDFs, images), by title.
  fileTitles: string[];
  fields: CopyChatField[];
  // How the conversation began (Clean My Draft keeps to one tidied
  // version); drafting when not given.
  mode?: CopyChatMode;
  // Which tab's Draft with Frank (phase119): Content's drafts the copy,
  // Production's the words for making the creative. Copy when not given.
  scope?: CopyChatScope;
  // The client's strategy for the month the post goes live (phase78),
  // ready to read; absent when nothing's been decided for it.
  strategy?: string | null;
  // The post's Notes for Designer (direct instruction): the visual plan the
  // copy has to fit, overall and by slide.
  designerNotes?: { overall: string; slides: string[] } | null;
  // The client's other posts, for their voice (direct instruction): the
  // latest copy of up to 8, Approved first.
  otherPosts?: OtherPost[];
  // What the client has asked for on their posts lately (direct
  // instruction): real corrections from the last 90 days, newest first.
  clientFeedback?: ClientFeedback[];
  // The workspace's proofreading rules, as rules to write by (phase122,
  // lib/proofread-rules.ts writingRules).
  writingRules?: string[];
}

export interface OtherPost {
  name: string;
  approved: boolean;
  formatLabel: string;
  // Each copy field, already labelled ("Caption", "VO"…).
  copy: { label: string; text: string }[];
}

export interface ClientFeedback {
  post: string;
  body: string;
  // Its sort (Tone and Brand, Copy Clarity…), when it's been sorted.
  category: string | null;
}

// Long pieces cut short, so a few big posts or comments can't swamp the
// prompt.
const clip = (text: string, max: number) => {
  const t = text.replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

function otherPostsBlock(posts: OtherPost[] | undefined): string | null {
  if (!posts?.length) return null;
  return [
    "This client's Approved posts, the voice they've signed off. Match their tone and the way they speak to the reader; never reuse their hooks, lines or phrases, and don't copy their structure.",
    ...posts.map(
      (p) =>
        `- "${p.name}" (${p.formatLabel}): ${p.copy
          .map((c) => `${c.label}: ${clip(c.text, 400)}`)
          .join(" | ")}`,
    ),
  ].join("\n");
}

function feedbackBlock(feedback: ClientFeedback[] | undefined): string | null {
  if (!feedback?.length) return null;
  return [
    "What the client has asked for in their comments, newest first. Treat it as standing direction for this post too. If any of it conflicts with the knowledge above, point the conflict out in your reply so your colleague can decide.",
    ...feedback.map((f) => `- On "${f.post}"${f.category ? ` (${f.category})` : ""}: ${clip(f.body, 300)}`),
  ].join("\n");
}

function designerNotesBlock(notes: CopyChatContext["designerNotes"]): string | null {
  if (!notes) return null;
  const slides = notes.slides.map((t, i) => (t.trim() ? `- Slide ${i + 1}: ${clip(t, 500)}` : null)).filter(Boolean);
  if (!notes.overall.trim() && !slides.length) return null;
  return [
    "The Notes for Designer: the visual plan this copy goes with. Write copy that fits it: Text on Image short enough for the space it gives the words, and a caption that adds to the visual rather than describing it.",
    notes.overall.trim() ? clip(notes.overall, 3000) : null,
    slides.length ? `By slide:\n${slides.join("\n")}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

export interface CopyChatTurn {
  role: "user" | "assistant";
  body: string;
}

export interface CopyDraft {
  label: string;
  fields: Record<string, string>;
}

// Clean My Draft (direct instruction): the copy as written, tidied.
export type CopyChatMode = "draft" | "review" | "clean";
export type CopyChatScope = "copy" | "production";

// A video's Thumbnail Text on Image (phase118), on Production's Draft with
// Frank.
export const THUMB_TEXT_FIELD: CopyChatField = { key: "thumbnail_text", label: "Thumbnail Text on Image" };

// A video post's VO script (phase88) as a chat field, after the copy.
export const VO_FIELD: CopyChatField = { key: "voiceover", label: "VO" };

// Text on Image as chat fields (direct instruction): one per slide for a
// carousel, one otherwise, alongside the formats' own copy fields.
const SLIDE_PREFIX = "slide_";
export function slideTextFields(slideCount: number | null): CopyChatField[] {
  return Array.from({ length: slideCount ?? 1 }, (_, i) => ({
    key: `${SLIDE_PREFIX}${i + 1}`,
    label: slideCount ? `Text on Image, Slide ${i + 1}` : "Text on Image",
  }));
}

export const isSlideField = (key: string) => key.startsWith(SLIDE_PREFIX);

// The editor's slide text as chat fields.
export function slideTextAsFields(slideText: string[]): Record<string, string> {
  return Object.fromEntries(slideText.map((t, i) => [`${SLIDE_PREFIX}${i + 1}`, t]));
}

// A draft's slide fields laid over the editor's slide text, by position:
// a slide the draft leaves out keeps what was there.
export function applySlideDraft(slideText: string[], fields: Record<string, string>): string[] {
  const next = [...slideText];
  for (const [key, value] of Object.entries(fields)) {
    if (!isSlideField(key)) continue;
    const i = Number(key.slice(SLIDE_PREFIX.length)) - 1;
    if (Number.isInteger(i) && i >= 0) {
      while (next.length < i) next.push("");
      next[i] = value;
    }
  }
  return next;
}

// What the person asked when they started, in their own words, so the
// conversation reads naturally afterwards.
// The fields a conversation covers (direct instruction): reviewing a draft
// reads, reviews and suggests only what's been written, as does cleaning
// it; drafting covers every field.
export function chatFields(mode: CopyChatMode, fields: CopyChatField[], currentFields: Record<string, string>): CopyChatField[] {
  return mode === "draft" ? fields : fields.filter((f) => currentFields[f.key]?.trim());
}

export function openingMessage(
  mode: CopyChatMode,
  currentFields: Record<string, string>,
  fields: CopyChatField[],
  scope: CopyChatScope = "copy",
): string {
  if (mode === "draft") {
    if (scope === "production") {
      const parts = fields.map((f) => (isSlideField(f.key) ? "Text on Image" : f.label)).filter((l, i, all) => all.indexOf(l) === i);
      const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : (parts[0] ?? "Text on Image");
      return `Draft the ${list} for this post from the concept.`;
    }
    return "Draft some copy for this post from the concept.";
  }
  const draft = draftListing(currentFields, fields);
  if (mode === "clean") return `Clean up my draft: keep what I've written, just tidy and refine it.\n\n${draft}`;
  return `Here's my first draft. What works, what doesn't, and how would you improve it?\n\n${draft}`;
}

// The copy as written, field by field.
function draftListing(currentFields: Record<string, string>, fields: CopyChatField[]): string {
  return fields
    .filter((f) => currentFields[f.key]?.trim())
    .map((f) => `${f.label}:\n${currentFields[f.key].trim()}`)
    .join("\n\n");
}

// Draft With Frank from a check (direct instruction): the person's own
// opening, the check's pointers as they left them, then the copy as
// written, which a review conversation works on.
export function pointersOpening(message: string, currentFields: Record<string, string>, fields: CopyChatField[]): string {
  const draft = draftListing(currentFields, fields);
  return draft ? `${message.trim()}\n\nMy draft:\n\n${draft}` : message.trim();
}

// What a check's pointers open Draft with Frank with: the ones to act on.
export function checkPointersMessage(check: string, pointers: { title: string; body: string }[]): string {
  return [
    `Write a better version of my copy using these pointers from ${check}, keeping what already works:`,
    ...pointers.map((p) => `- ${p.title}: ${p.body.trim()}`),
  ].join("\n");
}

const notes = (heading: string, list: { title: string; body: string }[]) =>
  list.length ? `${heading}:\n${list.map((n) => `- ${n.title}: ${n.body}`).join("\n")}` : null;

export function buildCopyChatPrompt(
  context: CopyChatContext,
  history: CopyChatTurn[],
  currentFields: Record<string, string>,
): string {
  return buildCopyChatPromptParts(context, history, currentFields).join("\n\n");
}

// The prompt in two parts (direct instruction: Draft with Frank was slow):
// what stays the same for every message of a conversation (the brief, the
// knowledge, the instructions), which Claude keeps for a few minutes and
// reads again quickly and cheaply, and what changes each message (the copy
// in the editor and the conversation).
export function buildCopyChatPromptParts(
  context: CopyChatContext,
  history: CopyChatTurn[],
  currentFields: Record<string, string>,
): [string, string] {
  const fieldList = context.fields.map((f) => `"${f.key}" (${f.label})`).join(", ");
  const current = context.fields
    .filter((f) => currentFields[f.key]?.trim())
    .map((f) => `${f.label}: ${currentFields[f.key].trim()}`)
    .join("\n");

  const stable = [
    context.scope === "production"
      ? "You are a senior copywriter at a content agency, working with a colleague on the words that go into making one post's creative: what's spoken over it and set on it. The caption is written separately. Be specific, warm and brief. Ground everything in the brief and the knowledge below; don't invent facts about the client."
      : "You are a senior copywriter at a content agency, working with a colleague on the copy for one post. Be specific, warm and brief. Ground everything in the brief and the knowledge below; don't invent facts about the client.",
    `Post: ${context.postName}`,
    `Format: ${context.formatLabel}`,
    context.concept ? `Concept:\n${context.concept}` : "Concept: none written yet.",
    context.approachNotes.length
      ? `What's already working in this post's copy (its WIIFM Direction: the psychology principles and biases it uses; build on them):\n${context.approachNotes.map((n) => `- ${n}`).join("\n")}`
      : null,
    context.formatDirection ? `Format direction (follow it):\n${context.formatDirection}` : null,
    context.writingRules?.length
      ? `The workspace's house rules. Every draft follows them; when reviewing, point out where the copy breaks one:\n${context.writingRules.map((r) => `- ${r}`).join("\n")}`
      : null,
    designerNotesBlock(context.designerNotes),
    context.strategy ?? null,
    notes("Workspace knowledge", context.agencyNotes),
    notes("Client knowledge", context.clientNotes),
    feedbackBlock(context.clientFeedback),
    otherPostsBlock(context.otherPosts),
    context.fileTitles.length ? `Attached knowledge files: ${context.fileTitles.join(", ")}.` : null,
    context.fields.some((f) => isSlideField(f.key))
      ? "Text on Image is the words set on the artwork itself, separate from the caption: short and easy to read at a glance, never a repeat of the caption. For a carousel, each slide's text moves the story on to the next. Include it in every draft."
      : null,
    context.fields.some((f) => f.key === VO_FIELD.key)
      ? "VO is the voiceover script, spoken over the video: written to be heard, in short natural sentences, paced to the video's length, and never a repeat of the caption or the Text on Image. Include it in every draft."
      : null,
    context.fields.some((f) => f.key === THUMB_TEXT_FIELD.key)
      ? "Thumbnail Text on Image is the few words on the video's cover: a hook that reads at thumbnail size, a handful of words, never a repeat of the first slide or line. Include it in every draft."
      : null,
    // A Meta ad's variants (decided directly, 11 Dec 2026).
    context.fields.some((f) => f.key === "primary_b")
      ? "Caption A, B and C are alternative versions of the ad's primary text, and Headline A to E of its headline: Meta shows them in rotation to find which works best. Each must work on its own as a complete ad with the others, on the same offer, but take a clearly different angle or hook, never a rewording of another. Keep each headline short, about 40 characters, as Meta cuts it off past that. Write every one of them in every draft, and when reviewing, say which caption or headline each note is about."
      : null,
    context.formatLabel.includes(" + ")
      ? `This post goes out as ${context.formatLabel}, and they share one set of fields: write one version of each field that works for all of them. Never split a field by platform ("IG: … LinkedIn: …").`
      : null,
    // Clean My Draft reads like an editor's notes (direct instruction, from
    // an example the team preferred): a verdict, then the lines that trip
    // the reader, each quoted with why and a fix, then the draft with those
    // fixes in.
    context.mode === "clean"
      ? [
          "Your colleague has asked you to clean up their draft, not rewrite it. Edit it the way a sharp, friendly editor would.",
          "Start with a verdict of one or two sentences: does it work, what's right about it (its tone, its best line, quoted), and that a few spots trip the reader.",
          "Read every line closely, as the reader will, for logic that doesn't hold, a line more formal or more storybook than the rest, clichés, a list or rhythm that breaks its pattern, and a word that says something the writer didn't mean. Then a numbered list of those spots, most important first, a handful at most. For each: a first line of just its number and the words in quotation marks, like 1. \"So began the hunt.\"; then, on the next line, plainly and briefly, why they trip the reader (the logic is off, it's more formal than the rest, it's a cliché, it breaks a pattern, a word says the wrong thing); then the fix, in their voice, or that it should be cut. When there's more than one field, say which field each note is on; with one, never name it. Where a line they might doubt works, say so and to keep it. Only real problems: never a note for the sake of one.",
          "Then the cleaned version: their draft with those fixes in, and grammar, spelling, punctuation and the house rules put right. Change nothing else. Keep their words, structure, angle and voice; add no new ideas, hooks, lines or claims.",
        ].join(" ")
      : null,
    context.mode === "clean"
      ? "Write your reply as plain text: no markdown, no asterisks, no headings. The verdict, then the numbered notes, each on its own lines; the cleaned version goes in the drafts, not the reply."
      : "Write your reply as plain text: no markdown, no asterisks, no headings. Keep it to a few sentences; the drafts carry the copy.",
    `When you propose copy, end your reply with one JSON block, fenced as \`\`\`json, shaped {"drafts":[{"label":"a few words on the angle","fields":{...}}]}, where fields uses only these keys: ${fieldList}. ${
      context.mode === "clean"
        ? 'Offer exactly one draft: the cleaned version of every field given, labelled "Cleaned up".'
        : context.fields.length > 4
          ? "Offer one or two drafts, each different."
          : "Offer up to three drafts, each different."
    } When you're only commenting or answering, leave the JSON out. Never mention the JSON in your prose.`,
  ];
  const turn = [
    current ? `The copy in the editor right now:\n${current}` : "The copy in the editor is empty.",
    "The conversation so far:",
    ...history.map((t) => `${t.role === "user" ? "Colleague" : "You"}: ${t.body}`),
    "You:",
  ];
  return [stable.filter(Boolean).join("\n\n"), turn.join("\n\n")];
}

// The drafts block: from its opening fence to the closing one, or to the
// end of the reply when Claude was cut off before closing it.
const FENCE = /```json\s*([\s\S]*?)(?:```|$)/i;

// The reply's prose as it should read: never the JSON (closed or not), and
// no markdown emphasis, which shows as raw asterisks. Also used to show
// messages saved before this, which can still hold a cut-off block.
export function cleanReplyBody(text: string): string {
  return text
    .replace(FENCE, "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .trim();
}

// Every complete object in the drafts array, even when the reply was cut
// off partway through a later one: a bracket count that skips strings.
function completeDrafts(json: string): unknown[] {
  const start = json.indexOf("[", json.indexOf('"drafts"'));
  if (start < 0) return [];
  const out: unknown[] = [];
  let depth = 0;
  let from = -1;
  let inString = false;
  for (let i = start + 1; i < json.length; i++) {
    const ch = json[i];
    if (inString) {
      if (ch === "\\") i++;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") {
      if (depth === 0) from = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && from >= 0) {
        try {
          out.push(JSON.parse(json.slice(from, i + 1)));
        } catch {
          // Not a whole draft after all; skip it.
        }
        from = -1;
      }
    } else if (ch === "]" && depth === 0) break;
  }
  return out;
}

// The prose to show, and any drafts offered (only the keys this post's
// formats use, and only non-empty ones). A block cut off partway keeps
// the drafts that were finished.
export function parseCopyChatReply(text: string, fields: CopyChatField[]): { body: string; drafts: CopyDraft[] } {
  const match = text.match(FENCE);
  const body = cleanReplyBody(text);
  if (!match) return { body, drafts: [] };
  const allowed = new Set(fields.map((f) => f.key));
  let raw: unknown[];
  try {
    raw = (JSON.parse(match[1]) as { drafts?: unknown[] }).drafts ?? [];
  } catch {
    raw = completeDrafts(match[1]);
  }
  const drafts = (raw as { label?: unknown; fields?: Record<string, unknown> }[])
    .map((d, i) => ({
      label: typeof d?.label === "string" && d.label.trim() ? d.label.trim() : `Draft ${i + 1}`,
      fields: Object.fromEntries(
        Object.entries(d?.fields ?? {}).filter(
          (entry): entry is [string, string] => allowed.has(entry[0]) && typeof entry[1] === "string" && !!entry[1].trim(),
        ),
      ),
    }))
    .filter((d) => Object.keys(d.fields).length > 0)
    .slice(0, 3);
  return { body: body || "Here are some options.", drafts };
}
