"use client";

import { useState, type CSSProperties } from "react";
import Link from "next/link";
import { Block, More, overWords, StatusPill, type Hover } from "@/components/home/parts";
import { FormatChips } from "@/components/project/FormatChips";
import { useBringBack, usePutOffUntilTomorrow } from "@/hooks/use-todo";
import { errorMessage } from "@/lib/errors";
import { postFormats } from "@/lib/formats";
import { isPutOff, OLD_DAYS, type PutOff, type Teammate, type Todo } from "@/lib/todo";

// A day's work, not every post there is.
const SHOWN = 8;

type Showing = "todo" | "off" | "old";

// What to do next, a line a post, the most urgent first (decided directly,
// 28 Dec 2026; lib/todo.ts works it out). A step goes by itself once it's
// done in Frank; Not Today hides one until tomorrow, for you alone.
export function TodoBlock({
  steps,
  putOff,
  team,
  hover,
}: {
  steps: { todo: Todo[]; old: Todo[] } | null | undefined;
  putOff: PutOff[] | undefined;
  // On Everyone's, who each step is for.
  team?: Record<string, Teammate>;
  hover: Hover;
}) {
  const [picked, setPicked] = useState<Showing>("todo");
  const [every, setEvery] = useState(false);
  const later = usePutOffUntilTomorrow();
  const back = useBringBack();
  // When this was opened; what's put off is until the midnight after.
  const [now] = useState(() => new Date());
  const lists = steps && putOff && { todo: steps.todo.filter((t) => !isPutOff(t, putOff, now)), off: steps.todo.filter((t) => isPutOff(t, putOff, now)), old: steps.old };
  const showing = lists?.[picked].length ? picked : "todo";
  const list = lists?.[showing];
  const shown = list && (every ? list : list.slice(0, SHOWN));
  const failed = later.error ?? back.error;
  const show = (to: Showing) => {
    setPicked(to);
    setEvery(false);
  };
  const tabs = lists && ([["todo", "Now"], ["off", "Not Today"], ["old", "Clear Up"]] as const).filter(([k]) => k === "todo" || lists[k].length);

  return (
    <Block
      title="To Do"
      sub={
        showing === "off"
          ? "Put off by you, back tomorrow."
          : showing === "old"
            ? `More than ${OLD_DAYS} days past their date: move each one, cancel it or mark it live.`
            : `${team ? "The team’s" : "Your"} next step on each post, most urgent first.`
      }
      side={
        tabs &&
        tabs.length > 1 && (
          <div className="tray" role="group" aria-label="Which steps">
            {tabs.map(([k, label]) => (
              <button key={k} type="button" aria-pressed={showing === k} onClick={() => show(k)}>
                {label}
                <span className="home-n">{lists[k].length}</span>
              </button>
            ))}
          </div>
        )
      }
    >
      {failed && (
        <p className="autherr" role="alert">
          {errorMessage(failed, "Couldn't change your list")}
        </p>
      )}
      {!list || !shown ? (
        <p className="home-empty">…</p>
      ) : !list.length ? (
        <p className="home-empty">Nothing to do right now.</p>
      ) : (
        <>
          {/* Down the first column, then the second. */}
          <ul className="home-list home-todo" style={{ "--rows": Math.ceil(shown.length / 2) } as CSSProperties}>
            {shown.map((t) => (
              <li key={t.post.id}>
                <Link
                  href={`/creatives/${t.post.id}${t.commentId ? `?comment=${t.commentId}` : ""}`}
                  prefetch={false}
                  onMouseOver={overWords(t.post, hover)}
                  onMouseLeave={hover.leave}
                  onClick={hover.close}
                >
                  <span className="home-what">
                    <b>{t.text}</b>
                    <span className="home-where">
                      <small>{[t.post.name, t.post.project.client.name, team && namesOf(t, team)].filter(Boolean).join(" · ")}</small>
                      <FormatChips ids={postFormats(t.post)} />
                    </span>
                    <span className="home-state">
                      <StatusPill post={t.post} />
                      <small className={t.late ? "home-miss" : "home-why"}>{t.why}</small>
                    </span>
                  </span>
                </Link>
                {showing === "todo" && (
                  <button type="button" className="btn sm" disabled={later.isPending} aria-label={`Not today: ${t.text}, ${t.post.name}`} onClick={() => later.mutate(t)}>
                    Not Today
                  </button>
                )}
                {showing === "off" && (
                  <button type="button" className="btn sm" disabled={back.isPending} aria-label={`Bring back: ${t.text}, ${t.post.name}`} onClick={() => back.mutate(t)}>
                    Bring Back
                  </button>
                )}
              </li>
            ))}
          </ul>
          <More n={list.length} shown={SHOWN} every={every} onToggle={() => setEvery((v) => !v)} />
        </>
      )}
    </Block>
  );
}

// "for Chavi and Arjun", "for Chavi and 2 others"; nobody's when it has no team.
function namesOf(t: Todo, team: Record<string, Teammate>): string {
  const names = t.who.flatMap((id) => (team[id] ? [team[id].name.split(" ")[0]] : []));
  if (!names.length) return "nobody on it yet";
  return `for ${names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(" and ")}`;
}
