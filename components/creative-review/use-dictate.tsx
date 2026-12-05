"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { recognitionCtor, speechError, type Recognition } from "./speech";
import { QUICK_COMMENT_OPENED } from "@/components/review/QuickComment";

type Phase = "idle" | "listening" | "tidying" | "tidied";

const join = (before: string, spoken: string) => [before.trimEnd(), spoken.trim()].filter(Boolean).join(before.trim() ? " " : "");

// Speaking a comment (decided directly, 4 Dec 2026): tap, speak, and the
// words go into the comment box as they're heard, after whatever's there;
// tap again to stop. For the team (`tidyFor`, the post), Frank then tidies
// them (app/api/ai/tidy-comment, one monthly AI request), with Undo back to
// what was heard; a client or a review link's visitor keeps the words as
// heard. Nothing is posted: they check it, then Post. Hidden where the
// browser can't turn speech into text (Firefox).
//
// The mic is an icon among Pin and Region, above the box (direct
// instruction, 4 Dec 2026), or beside Post where there's no such row (a
// reply, a phone), there a button; named in both, Speak or Stop (direct
// instruction, 5 Dec 2026). `mic` may be placed in both, one of them
// hidden, as
// they share this state. `status` (listening, tidying, Undo, a failure)
// goes by Post.
export function useDictate({
  text,
  onText,
  tidyFor,
}: {
  // The comment box's words, and setting them.
  text: string;
  onText: (text: string) => void;
  tidyFor?: string;
}): { mic: (className?: string, kind?: "tool" | "button") => React.ReactNode; status: React.ReactNode } {
  const supported = useSyncExternalStore(
    () => () => {},
    () => !!recognitionCtor(),
    () => false,
  );
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const before = useRef("");
  const said = useRef("");
  const heard = useRef("");
  const stopped = useRef(false);
  // The box's words as they last were set here, to tell when someone's
  // typed since and Undo would undo their typing too.
  const [tidiedText, setTidiedText] = useState<string | null>(null);

  // Stop listening if the box goes (posted, closed).
  useEffect(() => () => rec.current?.abort(), []);

  // A message goes after 5 seconds, or at once when the box is brought up
  // from the bubble over the artwork (direct instruction, 5 Dec 2026).
  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 5000);
    const clear = () => setError(null);
    window.addEventListener(QUICK_COMMENT_OPENED, clear);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener(QUICK_COMMENT_OPENED, clear);
    };
  }, [error]);

  if (!supported) return { mic: () => null, status: null };

  async function tidy() {
    setPhase("tidying");
    try {
      const res = await fetch("/api/ai/tidy-comment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creativeId: tidyFor, text: said.current }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Frank couldn't tidy it");
      const tidied = join(before.current, data.text as string);
      onText(tidied);
      setTidiedText(tidied);
      setPhase("tidied");
    } catch (e) {
      setError(`${e instanceof Error ? e.message : "Frank couldn't tidy it"}. Your words are in the box as heard.`);
      setPhase("idle");
    }
  }

  function start() {
    const Ctor = recognitionCtor();
    if (!Ctor) return;
    setError(null);
    setTidiedText(null);
    before.current = text;
    said.current = "";
    stopped.current = false;
    const r = new Ctor();
    r.lang = navigator.language || "en-GB";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const piece = e.results[i][0].transcript;
        if (e.results[i].isFinal) said.current = `${said.current} ${piece}`.trim();
        else interim += piece;
      }
      onText(join(before.current, `${said.current} ${interim}`));
    };
    r.onerror = (e) => {
      if (e.error === "aborted") return;
      stopped.current = true;
      setError(speechError(e.error, "speak a comment"));
      // Off at once: a refusal (Chrome on an iPhone) may never end, and
      // the red dot stayed on (reported directly, 5 Dec 2026).
      rec.current = null;
      setPhase("idle");
    };
    // Stopped, or the browser stopping on its own: the words as heard, then
    // tidied for the team.
    r.onend = () => {
      if (stopped.current) return;
      rec.current = null;
      heard.current = join(before.current, said.current);
      onText(heard.current);
      if (tidyFor && said.current.trim() && !stopped.current) void tidy();
      else setPhase("idle");
    };
    rec.current = r;
    setPhase("listening");
    r.start();
  }

  function stop() {
    rec.current?.stop();
  }

  function undo() {
    onText(heard.current);
    setTidiedText(null);
    setPhase("idle");
  }

  const listening = phase === "listening";
  const mic = (className = "", kind: "tool" | "button" = "tool") => (
    <button
      type="button"
      className={`${kind === "button" ? "btn sm" : "tool"} dictate ${className}`.trim()}
      aria-pressed={listening}
      aria-label={listening ? "Stop speaking" : "Speak a comment"}
      title={listening ? "Stop" : tidyFor ? "Speak it, and Frank tidies the words" : "Speak it"}
      disabled={phase === "tidying"}
      onClick={listening ? stop : start}
    >
      {listening ? (
        <span className="dictate-dot" aria-hidden="true" />
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
          <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
          <path d="M12 18v4" />
        </svg>
      )}
      {listening ? "Stop" : "Speak"}
    </button>
  );
  const status = error ? (
    <span className="dictate-err">{error}</span>
  ) : listening ? (
    <span className="dictate-note">Listening…</span>
  ) : phase === "tidying" ? (
    <span className="dictate-note">Tidying…</span>
  ) : phase === "tidied" && tidiedText === text ? (
    <span className="dictate-note">
      Tidied by Frank.{" "}
      <button type="button" className="linkish" onClick={undo}>
        Undo
      </button>
    </span>
  ) : null;
  return { mic, status };
}
