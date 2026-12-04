// A spoken comment, tidied (decided directly, 4 Dec 2026): what the
// browser heard, made into the words the person meant to write, before
// they post it. Pure, as the other prompt builders are; the route asks.

// Longer than any comment someone would speak at once.
export const MAX_SPOKEN = 4000;

export function buildTidyCommentPrompt(spoken: string): string {
  return [
    "Someone on a creative agency's team spoke a comment about a social media post, and their browser turned it into text. Tidy it into the comment they meant to write.",
    "Fix punctuation, capitals and obvious mishearings; take out filler (um, uh, like, you know) and words said twice; break it into sentences, and into short paragraphs only if it covers several points.",
    "Keep their words, their meaning, their language and their tone. Don't add anything they didn't say, don't drop a point they made, don't answer it, and don't summarise it.",
    "Reply with the tidied comment only: no quotes, no heading, nothing before or after it.",
    `What was heard:\n${spoken.trim()}`,
  ].join("\n\n");
}

// The model's answer as the comment: its text, without quotes or a label
// wrapped round it; what was heard, if it came back empty.
export function tidiedComment(reply: string, spoken: string): string {
  let text = reply.trim().replace(/^(tidied comment|comment)\s*:\s*/i, "");
  if (/^["“][\s\S]*["”]$/.test(text)) text = text.slice(1, -1).trim();
  return text || spoken.trim();
}
