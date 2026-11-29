// The workspace's house style (phase175): the layer under each brand's own
// voice, which overrides it. The platform's default (No Fluff's, from the
// concept generator's brief) until an Admin writes the workspace's own.
export const DEFAULT_HOUSE_STYLE = [
  "Plain, direct, human-sounding copy.",
  "Say the benefit to the customer early, in the opening line.",
  "No AI-sounding phrasing: no \"elevate\", \"unlock\", \"delve\", \"in today's fast-paced world\" and the like.",
  "No em dashes.",
  "No preachy or inspirational filler.",
].join("\n");

export const HOUSE_STYLE_MAX = 4000;

// What applies: the workspace's own, else the default.
export function houseStyle(saved: string | null | undefined): string {
  return saved?.trim() ? saved.trim() : DEFAULT_HOUSE_STYLE;
}
