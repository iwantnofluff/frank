// The browser's own speech-to-text (Chrome and Safari; not Firefox), not in
// TypeScript's own types, for Speak It and speaking a comment.

export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
export type RecognitionCtor = new () => Recognition;

export function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

// Each failure in plain words (reported directly: a browser that offers
// speech but can't reach its speech service, as an app's built-in browser,
// only said "Listening stopped"). `what` ends the last: "speak a post".
export function speechError(error: string, what: string): string {
  return error === "not-allowed"
    ? "Frank can't hear you: allow the microphone for this site in your browser, then try again."
    : error === "no-speech"
      ? "Nothing was heard. Try again, a little closer to the mic."
      : error === "audio-capture"
        ? "No microphone was found. Plug one in or check your sound settings, then try again."
        : error === "network" || error === "service-not-allowed" || error === "language-not-supported"
          ? iphoneNotSafari()
            ? `On an iPhone, only Safari lets a website turn speech into text. Tap the mic on your keyboard to speak instead, or open Frank in Safari to ${what}.`
            : `This browser can't turn speech into text. Open Frank in Chrome or Safari to ${what}.`
          : `Listening stopped (${error}). Try again.`;
}

// Chrome, Firefox, Edge or Opera on an iPhone or iPad (reported directly,
// 5 Dec 2026: Chrome on an iPhone offers speech, then refuses it, Apple
// keeping it to Safari). Its keyboard's own mic still works.
function iphoneNotSafari(): boolean {
  return typeof navigator !== "undefined" && /CriOS|FxiOS|EdgiOS|OPiOS/.test(navigator.userAgent);
}
