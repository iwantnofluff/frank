// A Paid Campaign planner's columns to start (decided directly, 4 Dec
// 2026): picked as the planner's type in the New Project window, its
// Columns step starts from these instead of the Social Media ones. Frank's
// own columns where they fit (Post Name as Ad Name, Caption/Copy as Ad
// Copy), the rest added for the project. Only a new planner; an existing
// one keeps its columns. Pure, so it's tested on its own.

export const PAID_CAMPAIGN_TYPE = "Paid Campaign";

// The Principles dropdown (decided directly): Cialdini's seven, then the
// common persuasion biases that don't repeat them.
export const PRINCIPLES = [
  "Reciprocity",
  "Commitment and Consistency",
  "Social Proof",
  "Authority",
  "Liking",
  "Scarcity",
  "Unity",
  "Loss Aversion",
  "Anchoring",
  "Framing",
  "Curiosity Gap",
  "Urgency",
  "Specificity",
  "Endowment Effect",
  "Decoy Effect",
  "Zero-Price Effect",
  "Contrast",
  "Storytelling",
  "Halo Effect",
];

type Type = "text" | "long_text" | "dropdown";
export interface PresetColumn {
  label: string;
  type: Type;
  options: { value: string; label: string }[] | null;
}

// A dropdown's choices, valued as a column added by hand is
// (parseOptions in hooks/use-create-custom-column.ts).
const choices = (labels: string[]) => labels.map((label) => ({ value: label.toLowerCase().replace(/[^a-z0-9]+/g, "_"), label }));

// In the planner's order after Week, Publish Date and Day (always first):
// Frank's own columns by key, the project's own by "new:<name>".
const ORDER: (string | { key: string; column: PresetColumn })[] = [
  "language",
  { key: "product", column: { label: "Product", type: "text", options: null } },
  "creative",
  { key: "principles", column: { label: "Principles", type: "dropdown", options: choices(PRINCIPLES) } },
  { key: "tg", column: { label: "TG", type: "long_text", options: null } },
  { key: "objective", column: { label: "Objective", type: "dropdown", options: choices(["Sales", "Awareness", "Retargeting", "Engagement"]) } },
  { key: "funnel", column: { label: "Funnel", type: "dropdown", options: choices(["Top", "Middle", "Bottom"]) } },
  "type",
  "status",
  { key: "headline", column: { label: "Headline", type: "text", options: null } },
  "postCopy",
  "imageOnText",
  "artwork",
  "concept",
  "voiceover",
  "notes",
  "approach",
];

// Frank's own columns it starts without (any can be ticked back on).
const OFF = ["time", "slides", "internalFeedback", "clientFeedback", "altText", "lead"];

const LABELS: Record<string, string> = { creative: "Ad Name", postCopy: "Ad Copy" };

// The Columns step's start for a Paid Campaign planner, from the planner's
// own column keys (any not named above, as a column added to Frank later,
// follow, unticked).
export function paidCampaignColumns(builtInKeys: string[]): {
  order: string[];
  hidden: string[];
  labels: Record<string, string>;
  added: Record<string, PresetColumn>;
} {
  const order: string[] = [];
  const added: Record<string, PresetColumn> = {};
  for (const item of ORDER) {
    if (typeof item === "string") {
      if (builtInKeys.includes(item)) order.push(item);
    } else {
      const key = `new:${item.key}`;
      order.push(key);
      added[key] = item.column;
    }
  }
  const rest = builtInKeys.filter((k) => !order.includes(k));
  return {
    order: [...order, ...rest],
    hidden: rest.filter((k) => OFF.includes(k) || !ORDER.includes(k)),
    labels: { ...LABELS },
    added,
  };
}

// The planner's own fields, by the key each was made with (a column's key is
// its first name, slugged, with a suffix, and stays as it's renamed): where
// each sits in the post window's Details (decided directly, 4 Dec 2026), or
// -1 for any other column, which stays under Other Fields.
const OWN_FIELDS = ORDER.flatMap((item) => (typeof item === "string" ? [] : [item.column.label.toLowerCase().replace(/[^a-z0-9]+/g, "_")]));
export function paidFieldPosition(columnKey: string): number {
  return OWN_FIELDS.indexOf(columnKey.replace(/_[a-z0-9]+$/, ""));
}
