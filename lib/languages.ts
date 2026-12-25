// A post's language (phase187, decided directly, 2 Dec 2026): one per post,
// the official EU languages, Hindi and Hinglish, A to Z (English among
// them since a client's starred ones lead the lists instead, phase191).
// Stored by name; the database checks the same list
// (supabase/migrations/phase187_language_and_duplicate.sql, and phase191
// for a client's stars).
export const LANGUAGES = [
  "Bulgarian",
  "Croatian",
  "Czech",
  "Danish",
  "Dutch",
  "English",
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

// Whether a post is in the Feed of the one that's open: one language at a
// time (direct instruction, 25 Dec 2026: a post and its translation read as
// repeats). A post with no language is in every one, and every post is in
// its.
export function inFeedOf(post: { language?: string | null }, open: { language?: string | null } | null | undefined): boolean {
  return !post.language || !open?.language || post.language === open.language;
}

// A client's starred languages first, in the list's order, then the rest
// (direct instruction, 3 Dec 2026). Anything starred that isn't a language
// is ignored.
export function languageGroups(starred: readonly string[] | null | undefined): { starred: Language[]; rest: Language[] } {
  const on = new Set(starred ?? []);
  return {
    starred: LANGUAGES.filter((l) => on.has(l)),
    rest: LANGUAGES.filter((l) => !on.has(l)),
  };
}
