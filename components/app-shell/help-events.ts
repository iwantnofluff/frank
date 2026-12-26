"use client";

// How the rest of Frank opens Help and Ask Frank. Apart from the panel, so
// that asking for it doesn't bring all of Help's articles with every page.

// Opens Help at one article from anywhere (a tip's Read More): the header
// listens for it.
export const HELP_OPEN_EVENT = "frank:open-help";
// Search's "Ask Frank: …" (direct instruction, 8 Dec 2026): asks at once.
export const ASK_FRANK_EVENT = "frank:ask";
export function askFrank(question: string) {
  window.dispatchEvent(new CustomEvent(ASK_FRANK_EVENT, { detail: { question } }));
}
export function openHelpArticle(id: string) {
  window.dispatchEvent(new CustomEvent(HELP_OPEN_EVENT, { detail: { id } }));
}

// Opened at Help or at Ask Frank, from the header's two buttons or Search's
// "Ask Frank: …" (a question to ask at once); `at` makes asking again count.
export interface PanelGo {
  to: "help" | "ask";
  at: number;
  question?: string;
}
