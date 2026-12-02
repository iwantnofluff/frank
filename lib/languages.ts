// A post's language (phase187, decided directly, 2 Dec 2026): one per post,
// English first as the most used, then the other official EU languages,
// Hindi and Hinglish, A to Z. Stored by name; the database checks the
// same list (supabase/migrations/phase187_language_and_duplicate.sql).
export const LANGUAGES = [
  "English",
  "Bulgarian",
  "Croatian",
  "Czech",
  "Danish",
  "Dutch",
  "Estonian",
  "Finnish",
  "French",
  "German",
  "Greek",
  "Hindi",
  "Hinglish",
  "Hungarian",
  "Irish",
  "Italian",
  "Latvian",
  "Lithuanian",
  "Maltese",
  "Polish",
  "Portuguese",
  "Romanian",
  "Slovak",
  "Slovenian",
  "Spanish",
  "Swedish",
] as const;

export type Language = (typeof LANGUAGES)[number];

// The Languages filter's keys: each language, and "none" for a post with
// none picked yet.
export type LanguageKey = Language | "none";
export const ALL_LANGUAGE_KEYS: LanguageKey[] = [...LANGUAGES, "none"];

// What the filter's button says, as Statuses' does.
export function languageFilterLabel(keys: LanguageKey[]): string {
  if (keys.length === ALL_LANGUAGE_KEYS.length) return "All Languages";
  if (keys.length === 0) return "No Languages";
  if (keys.length === 1) return keys[0] === "none" ? "No Language" : keys[0];
  return `${keys.length} Languages`;
}

export function languageKey(post: { language?: string | null }): LanguageKey {
  return (post.language as Language | null | undefined) ?? "none";
}
