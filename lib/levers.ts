// The concept generator's psychology levers (phase175; each workspace's own
// since phase177), each from one framework. A concept is built on one primary lever and at
// most one supporting one (its build brief).
export type LeverFramework = "cialdini" | "biases" | "cashvertising";

export const LEVER_FRAMEWORKS: { key: LeverFramework; label: string }[] = [
  { key: "cialdini", label: "Cialdini's Principles" },
  { key: "biases", label: "Behavioural Biases" },
  { key: "cashvertising", label: "Ca$hvertising" },
];

export interface Lever {
  id: string;
  framework: LeverFramework;
  name: string;
  definition: string;
  applications: string | null;
  examples: string | null;
  position: number;
  active: boolean;
}

export const LEVER_COLUMNS = "id, framework, name, definition, applications, examples, position, active";

// What an admin sends to add or change a lever, checked the same way the
// database does; a message for the first problem, else the clean values.
export function leverInput(body: Record<string, unknown>):
  | { error: string }
  | { value: { framework: LeverFramework; name: string; definition: string; applications: string | null; examples: string | null } } {
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const framework = text(body.framework);
  if (!LEVER_FRAMEWORKS.some((f) => f.key === framework)) return { error: "Pick its framework" };
  const name = text(body.name);
  if (!name) return { error: "Give the lever a name" };
  if (name.length > 120) return { error: "Keep the name under 120 characters" };
  const definition = text(body.definition);
  if (!definition) return { error: "Say what the lever is" };
  if (definition.length > 2000) return { error: "Keep the definition under 2,000 characters" };
  return {
    value: {
      framework: framework as LeverFramework,
      name,
      definition,
      applications: text(body.applications) || null,
      examples: text(body.examples) || null,
    },
  };
}
