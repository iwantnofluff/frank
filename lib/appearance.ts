// Light or dark (phase261): each person's own, from My Profile's
// Preferences. "system" is whichever their computer or phone is set to.
export type Appearance = "light" | "dark" | "system";

export const APPEARANCES: { key: Appearance; label: string; hint: string }[] = [
  { key: "light", label: "Light", hint: "What everyone starts on." },
  { key: "dark", label: "Dark", hint: "Easier on the eyes in a dim room." },
  { key: "system", label: "Match My Device", hint: "Light or dark, as your computer or phone is set." },
];

export const DARK_QUERY = "(prefers-color-scheme: dark)";

export function asAppearance(value: string | null | undefined): Appearance {
  return value === "dark" || value === "system" ? value : "light";
}

// Run in the page before anything's drawn (app/(app)/layout.tsx), so a dark
// page never flashes white.
export function appearanceScript(appearance: Appearance): string {
  if (appearance === "light") return "";
  const set = 'document.documentElement.dataset.theme="dark";';
  return appearance === "dark" ? set : `if(matchMedia("${DARK_QUERY}").matches)${set}`;
}
