// A client's monthly strategy (phase78, decided directly): what's been
// decided for the month, in named fields. Draft with Frank reads the month
// a post goes live in; empty fields are left out.

export const STRATEGY_FIELDS = [
  { key: "objective", label: "Objective", hint: "What this month's content is for." },
  { key: "key_messages", label: "Key messages", hint: "What every post should get across." },
  { key: "themes", label: "Themes and campaigns", hint: "What's running this month." },
  { key: "offers", label: "Offers and promotions", hint: "Anything on sale or on offer." },
  { key: "key_dates", label: "Key dates", hint: "Launches, events and days to mark." },
  { key: "notes", label: "Notes", hint: "Anything else decided for the month." },
] as const;

export type StrategyFieldKey = (typeof STRATEGY_FIELDS)[number]["key"];
export type StrategyFields = Record<StrategyFieldKey, string | null>;

// The workspace's own fields as a month gives them (phase197, decided
// directly 7 Dec 2026): its filled ones, named and in the workspace's
// order, from the computed column `extra_fields`.
export interface ExtraField {
  id: string;
  label: string;
  value: string;
}
export type StrategyRow = Partial<StrategyFields> & { extra_fields?: ExtraField[] | null };

// What to select for a month to hand Frank: its six fields and its own.
export const STRATEGY_SELECT = "objective, key_messages, themes, offers, key_dates, notes, extra_fields";

// A month as its first day, YYYY-MM-01, from a date or an ISO string.
export function monthOf(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-01`;
}

// "October 2026".
export function monthLabel(month: string): string {
  return new Date(`${month}T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });
}

// The month after (or before, with -1).
export function addMonths(month: string, n: number): string {
  const d = new Date(`${month}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return monthOf(d);
}

// The filled fields only, in order: the six, then the workspace's own.
export function filledFields(row: StrategyRow | null | undefined): { key: string; label: string; value: string }[] {
  const own = STRATEGY_FIELDS.filter((f) => row?.[f.key]?.trim()).map((f) => ({ key: f.key as string, label: f.label as string, value: row![f.key]!.trim() }));
  const extra = (Array.isArray(row?.extra_fields) ? row!.extra_fields : [])
    .filter((f) => f && typeof f.label === "string" && typeof f.value === "string" && f.value.trim())
    .map((f) => ({ key: `extra:${f.id}`, label: f.label, value: f.value.trim() }));
  return [...own, ...extra];
}

// A month's strategy as a client's Report shows it (phase246): what was
// decided, without the team's notes, the workspace's own fields, or a box
// only holding a "work in progress".
export interface PlanField {
  label: string;
  value: string;
}
const HOLDING = /^(work in progress|wip|tbc|tbd|pending|n\/?a|none|-)\.?$/i;
// What Frank writes the report from: all of that, with the workspace's own.
export function reportStrategy(row: StrategyRow | null | undefined): (PlanField & { key: string })[] {
  return filledFields(row).filter((f) => f.key !== "notes" && !HOLDING.test(f.value));
}
export function planOf(row: StrategyRow | null | undefined): PlanField[] {
  return reportStrategy(row)
    .filter((f) => !f.key.startsWith("extra:"))
    .map(({ label, value }) => ({ label, value }));
}

// For a prompt: the month's filled fields, or null when there are none.
export function strategyForPrompt(month: string, row: StrategyRow | null | undefined): string | null {
  const filled = filledFields(row);
  if (!filled.length) return null;
  return `The client's strategy for ${monthLabel(month)}, the month this post goes live (follow it):\n${filled
    .map((f) => `${f.label}: ${f.value}`)
    .join("\n")}`;
}
