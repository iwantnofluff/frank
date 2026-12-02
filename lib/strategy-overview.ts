import { filledFields, monthLabel, type StrategyFields } from "./monthly-strategy.ts";
import { isPendingNote } from "./knowledge-sections.ts";

// The overview in each Strategy box on a client's page (phase83, decided
// directly): what it's written from, and a fingerprint of that, worked out
// the same way on the page and on the server, so the page knows when an
// overview is out of date and the server only rewrites one that is.

export const OVERVIEW_SECTIONS = {
  tone: "Tone of Voice",
  audience: "Target Audience",
  features: "Prioritised Features",
} as const;
export type OverviewSection = keyof typeof OVERVIEW_SECTIONS;

export interface OverviewEntry {
  kind: string;
  title: string;
  body: string | null;
}

// A Knowledge section's entries as text: a note's words in full; a link,
// file or picture by its name only (Frank can't read those here).
export function sectionSource(entries: OverviewEntry[]): string {
  return entries
    // Not one still reading Pending (phase172).
    .filter((e) => !isPendingNote(e))
    .map((e) => {
      const title = e.title?.trim();
      if (e.kind === "text" && e.body?.trim()) return title ? `${title}: ${e.body.trim()}` : e.body.trim();
      const what = e.kind === "link" ? "A link" : e.kind === "image" ? "A picture" : "A file";
      return title ? `${what} named "${title}"` : null;
    })
    .filter((line): line is string => !!line)
    .join("\n\n");
}

// A month's strategy as text, its filled fields only.
export function monthSource(row: Partial<StrategyFields> | null | undefined): string {
  return filledFields(row)
    .map((f) => `${f.label}: ${f.value}`)
    .join("\n\n");
}

// The box's key in client_strategy_overviews.
export function monthSection(month: string): string {
  return `month:${month}`;
}

// Which way overviews are written: changing it (as when they became
// paragraphs) has each box rewritten once, the next time the team opens it.
const OVERVIEW_STYLE = "paragraphs-1";
// Prioritised Features as a short numbered list instead (direct
// instruction, 27 Nov 2026).
const LIST_STYLE = "list-1";
// Target Audience as its groups, Primary first, and Tone of Voice as a few
// short, punchy lines (direct instruction, 2 Dec 2026: easier to take in).
const AUDIENCE_STYLE = "audience-1";
const TONE_STYLE = "tone-1";

export type OverviewStyle = "paragraphs" | "list" | "audience" | "tone";

// How a box is written: a month's strategy stays in paragraphs.
export function overviewStyle(section: string): OverviewStyle {
  if (section === "features") return "list";
  if (section === "audience") return "audience";
  if (section === "tone") return "tone";
  return "paragraphs";
}

// Whether a box is written as a numbered list rather than paragraphs.
export function isListSection(section: string): boolean {
  return overviewStyle(section) === "list";
}

const STYLE_KEYS: Record<OverviewStyle, string> = {
  paragraphs: OVERVIEW_STYLE,
  list: LIST_STYLE,
  audience: AUDIENCE_STYLE,
  tone: TONE_STYLE,
};

// The fingerprint an overview is saved with: what it's from, and how it's
// written.
export function overviewHash(source: string, section?: string): string {
  const style = section ? overviewStyle(section) : "paragraphs";
  return sourceHash(`${STYLE_KEYS[style]}\n${source}`);
}

// FNV-1a, 32-bit: the same in the browser and on the server.
export function sourceHash(source: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < source.length; i++) {
    h ^= source.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, "0");
}

// What Frank is asked to write.
export function overviewPrompt(clientName: string, what: string, source: string, style: OverviewStyle = "paragraphs"): string {
  const intro = [
    `You write short snapshots for an agency team about their client ${clientName}.`,
    `Below is everything the team has recorded as the client's ${what}.`,
  ];
  if (style === "list") {
    return [
      ...intro,
      "List the features as a numbered list, the most important first, so someone can take them in at a glance before starting work for this client.",
      "One feature per line, written as 1. 2. 3. and so on, each two to six words, at most eight.",
      "Use only what is below; never add anything, and don't give advice of your own.",
      "The list only: no heading, no preamble, no sentences around it, no other markdown.",
      "",
      source,
    ].join("\n");
  }
  if (style === "audience") {
    return [
      ...intro,
      "List the audience groups so someone can take them in at a glance before starting work for this client.",
      'One group per line, written as "Primary: " then who they are, then "Secondary: ", "Tertiary: " for the next, in order of importance; any more after that start "Also: ".',
      "If what is below ranks the groups, keep that order; if it doesn't, the one it says most about comes first. If there's only one group, write only the Primary line.",
      "After the label, at most twelve words: who they are and what matters to them, as a phrase, not a sentence.",
      "Use only what is below; never add anything, and don't give advice of your own.",
      "The lines only: no heading, no preamble, no bullets, no other markdown.",
      "",
      source,
    ].join("\n");
  }
  if (style === "tone") {
    return [
      ...intro,
      "Capture the tone of voice in three or four short, punchy sentences, so someone gets it in seconds before writing for this client.",
      "Each sentence on its own line, at most seven words, the most important first. Cover the voice, how it speaks, and what it never does.",
      "Use only what is below; never add anything, and don't give advice of your own.",
      "The sentences only: no heading, no preamble, no bullets or numbers, no markdown, and don't start with the client's name.",
      "",
      source,
    ].join("\n");
  }
  return [
    ...intro,
    "Rewrite it as an overview of 60 to 100 words that someone could read in a few seconds before starting work for this client,",
    "in two or three short paragraphs, each about one idea, separated by a blank line.",
    "Cover all of it, the most important first. Use only what is below; never add anything.",
    "Describe what has been recorded; don't give advice, recommendations or conclusions of your own.",
    "Plain sentences only: no headings, no lists, no markdown, no preamble, and don't start with the client's name or the section's name.",
    "",
    source,
  ].join("\n");
}

// A Target Audience overview's groups, each with its label; null when it
// isn't written that way (one written before, as paragraphs).
export function audienceGroups(overview: string): { label: string; text: string }[] | null {
  const lines = overview
    .split("\n")
    .map((l) => l.replace(/\*\*/g, "").replace(/^[-*•]\s+/, "").trim())
    .filter(Boolean);
  const groups = lines.map((l) => /^([A-Za-z][A-Za-z ]{0,20}):\s+(.+)$/.exec(l));
  if (!groups.length || groups.some((g) => !g)) return null;
  return groups.map((g) => ({ label: g![1].trim(), text: g![2].trim() }));
}

// A Tone of Voice overview's lines; null when it's paragraphs (one written
// before, with sentences running on).
export function toneLines(overview: string): string[] | null {
  const lines = overview
    .split("\n")
    .map((l) => l.replace(/\*\*/g, "").replace(/^([-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.some((l) => l.split(/\s+/).length > 16)) return null;
  return lines;
}

// The label of a month's box.
export function monthWhat(month: string): string {
  return `strategy for ${monthLabel(month)}`;
}

// A list overview's items, without their numbers; null when it isn't a
// numbered list (one written before, as paragraphs).
export function overviewItems(overview: string): string[] | null {
  const lines = overview
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length || !lines.every((l) => /^\d+[.)]\s+/.test(l))) return null;
  return lines.map((l) => l.replace(/^\d+[.)]\s+/, "").replace(/\*\*/g, "").trim()).filter(Boolean);
}

// An overview's paragraphs, however many blank lines Frank put between them.
export function overviewParagraphs(overview: string): string[] {
  return overview
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// The month's box on a client's page (direct instruction): "Oct 2026
// Strategy". Fixed names, as some browsers shorten September to "Sept".
export function monthBoxLabel(month: string): string {
  const [y, m] = month.split("-");
  return `${MONTHS_SHORT[Number(m) - 1]} ${y} Strategy`;
}
