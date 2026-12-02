import { LANGUAGES, type Language } from "../languages.ts";

// A post's language from its words (phase188, decided directly: Frank's
// AI, as it alone tells Hinglish from English). Asked for one name from the
// list, or Unknown when it can't tell; anything else is ignored.
export function buildDetectLanguagePrompt(text: string): string {
  return [
    "Which language is this social media post written in?",
    `Answer with exactly one of these, and nothing else: ${LANGUAGES.join(", ")}, Unknown.`,
    "Hinglish means Hindi and English mixed, written in the Latin alphabet. Hindi means Hindi in Devanagari.",
    "Ignore hashtags, brand names, handles and links. Answer Unknown if there are too few words to tell.",
    "",
    "The post:",
    text.slice(0, 2000),
  ].join("\n");
}

export function parseDetectedLanguage(answer: string): Language | null {
  const word = answer.trim().replace(/[.\s"']+$/g, "").replace(/^["'\s]+/, "");
  return (LANGUAGES as readonly string[]).find((l) => l.toLowerCase() === word.toLowerCase()) as Language | undefined ?? null;
}

// Enough words to tell (a few short words, or an emoji or two, aren't).
export function enoughToDetect(text: string): boolean {
  return text.replace(/#[\p{L}\p{N}_]+|@[\w.]+|https?:\/\/\S+/gu, " ").trim().split(/\s+/).filter((w) => /\p{L}/u.test(w)).length >= 4;
}
