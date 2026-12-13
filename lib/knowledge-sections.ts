// The fixed sections of the client knowledge folder (spec section 22), with
// About first (direct instruction). Fixed by design — users cannot add,
// remove or rename them.
export const KNOWLEDGE_SECTIONS = [
  { key: "about", label: "About", blurb: "Who the client is: their story, what they do and where. Everything Frank drafts, checks and suggests starts here." },
  // The concept generator's brand brain (direct instruction, 29 Nov 2026,
  // from its brief: the discovery doc's questions), added among the areas
  // where they belong.
  { key: "vision_mission", label: "Vision and Mission", blurb: "Where the brand is heading and why it exists. Keeps Frank's ideas pointed at the bigger goal." },
  { key: "tone", label: "Tone of Voice", blurb: "How the brand sounds, with lines that are and aren't them. Frank's drafts follow it, and Check Brand checks copy against it." },
  { key: "audience", label: "Target Audience", blurb: "Who the posts speak to: a primary and a secondary group, what they care about and what holds them back. Every WIIFM is written for them." },
  { key: "features", label: "Prioritised Features", blurb: "What the brand leads with, most important first. Frank chooses features in this order for drafts and ideas." },
  { key: "brand_research", label: "Brand Research", blurb: "What's known about the brand, its category and its customers: surveys, reviews, reports. Background Frank can draw on." },
  { key: "products", label: "Products and Services", blurb: "What the brand sells: its ranges, best sellers and new launches. Keeps copy accurate about what's on offer." },
  { key: "markets", label: "Markets", blurb: "Where the brand sells: cities, regions or countries. Decides which festivals and dates Frank considers." },
  { key: "competitors", label: "Competitors", blurb: "Who the brand competes with, and what they lean on. Helps Frank find angles they aren't using." },
  { key: "brands_admired", label: "Brands They Look Up To", blurb: "Brands outside the category the client admires, and why. A guide to the feel they're after." },
  { key: "weaknesses", label: "Weaknesses", blurb: "Where the brand falls short, honestly. So Frank doesn't overclaim, and can answer the doubts customers have." },
  { key: "online_presence", label: "Online Presence", blurb: "Each channel the brand is on, with its handle or link and what it's used for. Tells Frank where and how the brand posts.", titleHint: "Channel, such as Instagram", bodyHint: "The handle or link, and what it's used for." },
  // The only place a claim can come from (the brief): one note a claim,
  // its title the claim, its text where it comes from.
  { key: "proof_bank", label: "Proof Bank", blurb: "Facts, figures, awards and testimonials the brand can use, one a note, each with its source. The only place a claim in Frank's copy may come from.", titleHint: "The claim, as it can be said", bodyHint: "Where it comes from: the study, award, testimonial or figure, and its date." },
  // The client's industry's dates (direct instruction, 28 Nov 2026):
  // awards, festivals, trade events and special days worth planning around.
  { key: "industry_dates", label: "Industry Dates, Events and Special Occasions", blurb: "Awards, festivals, trade events and special days that matter in the client's industry. Frank plans posts around them." },
  { key: "moodboard", label: "Moodboard and References", blurb: "Images, links and files that show the look and feel the client wants. A reference for designers and for Frank's design suggestions." },
  // blurb: what goes in it and what Frank uses it for (direct instruction:
  // each area says so under its title).
] as { key: string; label: string; blurb: string; titleHint?: string; bodyHint?: string }[];

// A client's Rules, a Knowledge page of their own above Discovery (decided
// directly, 13 Dec 2026; were Client Rules, one area of Discovery, phase217).
// Frank never breaks them: drafting, proofreading, the checks and concepts
// all read them.
export const RULES_SECTIONS = [
  { key: "rules_language", label: "Language", blurb: "How the client writes: British or American spelling, grammar, punctuation, how numbers, dates and prices are written, and words always written a certain way. Frank's drafts follow it and proofreading checks it." },
  { key: "rules_copy", label: "Copy (Do's and Don'ts)", blurb: "What the client's copy always does, and never does. Frank never breaks them, and checks copy against them.", titlePrefix: "Copy " },
  { key: "rules_creative", label: "Creative (Do's and Don'ts)", blurb: "What the client's artwork and video always do, and never do. Frank follows them in design directions and checks artwork against them.", titlePrefix: "Creative " },
] as { key: string; label: string; blurb: string; titleHint?: string; bodyHint?: string; titlePrefix?: string }[];
export const RULES_KEYS = RULES_SECTIONS.map((s) => s.key);

// Every section, Rules first, for anything naming a note's section.
export const ALL_KNOWLEDGE_SECTIONS = [...RULES_SECTIONS, ...KNOWLEDGE_SECTIONS];

// A section's name as Frank is given it beside a note: a Rules section
// says it's a rule ("Rules: Copy (Do's and Don'ts)").
export const SECTION_LABELS_FOR_AI: Record<string, string> = Object.fromEntries([
  ...RULES_SECTIONS.map((s) => [s.key, `Rules: ${s.label}`]),
  ...KNOWLEDGE_SECTIONS.map((s) => [s.key, s.label]),
]);

export type KnowledgeSectionKey = string;

// A note still to be written: every client starts with some reading
// "Pending" (phase172). Frank skips them, so nothing it writes or checks
// leans on a placeholder.
export const PENDING_NOTE = "Pending";
export function isPendingNote(entry: { kind?: string | null; body?: string | null }): boolean {
  return (entry.kind ?? "text") === "text" && (entry.body ?? "").trim().toLowerCase() === "pending";
}
