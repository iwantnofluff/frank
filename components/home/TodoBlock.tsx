"use client";

import { useState } from "react";
import Link from "next/link";
import { Block, More, overWords, StatusPill, type Hover } from "@/components/home/parts";
import { FormatChips } from "@/components/project/FormatChips";
import { useBringBack, usePutOffUntilTomorrow } from "@/hooks/use-todo";
import { errorMessage } from "@/lib/errors";
import { postFormats } from "@/lib/formats";
import { teamRoleLabel, type TeamRole } from "@/lib/team-roles";
import { BUSY, isPutOff, LEAD_ROLES, OLD_DAYS, type PutOff, type Teammate, type Todo } from "@/lib/todo";

// As the other blocks: a day's work, not every post there is.
const SHOWN = 6;

interface Props {
  me: Teammate | undefined;
  steps: { todo: Todo[]; old: Todo[] } | null | undefined;
  putOff: PutOff[] | undefined;
  people: Record<string, Teammate> | undefined;
  // Everyone's, so each step says who it's for.
  everyone: boolean;
  hover: Hover;
}

// What to do next, a line a post, the most urgent first (decided directly,
// 28 Dec 2026; lib/todo.ts works it out), and beside it what this person
// has put on hold until tomorrow (split in two by direct instruction). A
// step goes by itself once it's done in Frank.
export function TodoBlocks({ me, steps, putOff, people, everyone, hover }: Props) {
  const [clearing, setClearing] = useState(false);
  const hold = usePutOffUntilTomorrow();
  const back = useBringBack();
  // When this was opened; a hold is until the midnight after.
  const [now] = useState(() => new Date());
  const ready = steps && putOff;
  const today = ready ? steps.todo.filter((t) => !isPutOff(t, putOff, now)) : null;
  const held = ready ? steps.todo.filter((t) => isPutOff(t, putOff, now)) : null;
  const old = clearing && !!steps?.old.length;
  return (
    <>
      <Block
        title="To Do (Today)"
        tip={<HowItsMade me={me} everyone={everyone} />}
        sub={old ? `More than ${OLD_DAYS} days past their date: move, cancel or mark live.` : `${everyone ? "The team’s" : "Your"} next step on each post, most urgent first.`}
        side={
          today &&
          !!steps?.old.length && (
            <div className="tray" role="group" aria-label="Which steps">
              <button type="button" aria-pressed={!old} onClick={() => setClearing(false)}>
                Today
                <span className="home-n">{today.length}</span>
              </button>
              <button type="button" aria-pressed={old} onClick={() => setClearing(true)}>
                Clear Up
                <span className="home-n">{steps.old.length}</span>
              </button>
            </div>
          )
        }
      >
        <Failed error={hold.error} />
        <Steps
          key={old ? "old" : "today"}
          list={old ? steps!.old : today}
          people={people}
          everyone={everyone}
          hover={hover}
          empty="Nothing to do right now."
          button={old ? undefined : { label: "Hold", busy: hold.isPending, onClick: (t) => hold.mutate(t) }}
        />
      </Block>
      <Block title="To Do (Hold)" sub="Held by you, back in Today tomorrow.">
        <Failed error={back.error} />
        <Steps list={held} people={people} everyone={everyone} hover={hover} empty="Nothing on hold. Press Hold on a step to leave it until tomorrow." button={{ label: "Bring Back", busy: back.isPending, onClick: (t) => back.mutate(t) }} />
      </Block>
    </>
  );
}

// The i beside To Do (direct instruction, 29 Dec 2026): how the list is made.
const WORK: Record<TeamRole, string> = {
  account_management: "Replies to clients, posts to send them and approvals to chase",
  strategy: "Concepts to check, and the steps everyone on a post shares",
  content: "Concepts, copy, and comments about the copy",
  design: "Images and carousels to make, change and check",
  production: "Videos to make, change and check",
  marketing: "The steps everyone on a post shares, such as checks and changes",
  leadership: "The steps everyone on a post shares, such as checks and changes",
  other: "The steps everyone on a post shares, such as checks and changes",
};
function HowItsMade({ me, everyone }: { me: Teammate | undefined; everyone: boolean }) {
  return (
    <>
      <p>Frank works this out from your posts as they are now. It uses no AI.</p>
      {everyone ? (
        <p>
          <b>What’s here</b> The next step on every post you can see, and who it’s for by the position they hold.
        </p>
      ) : (
        <p>
          <b>{me?.role ? `Yours, as ${teamRoleLabel(me.role)}` : "What’s here"}</b> {me?.role ? `${WORK[me.role]}, on the posts you’re on.` : "The next step on the posts you’re on. Set your role type in My Profile to see only the steps that fit it."}
          {me?.lead && me.role && LEAD_ROLES.includes(me.role) && " As a Team lead, also your team’s checks, busy comments and late work on every other post you can see."}
        </p>
      )}
      <p>
        <b>The order</b> The closest date first. A post moves up when the client is waiting on you, when it has {BUSY} or more open comments, or when more of it is missing.
      </p>
      <p>If nobody on a post holds the right position, everyone on it sees the step.</p>
    </>
  );
}

function Failed({ error }: { error: unknown }) {
  if (!error) return null;
  return (
    <p className="autherr" role="alert">
      {errorMessage(error, "Couldn't change your list")}
    </p>
  );
}

function Steps({
  list,
  people,
  everyone,
  hover,
  empty,
  button,
}: {
  list: Todo[] | null;
  people: Record<string, Teammate> | undefined;
  everyone: boolean;
  hover: Hover;
  empty: string;
  button?: { label: string; busy: boolean; onClick: (t: Todo) => void };
}) {
  const [every, setEvery] = useState(false);
  if (!list) return <p className="home-empty">…</p>;
  if (!list.length) return <p className="home-empty">{empty}</p>;
  return (
    <>
      <ul className="home-list home-todo">
        {(every ? list : list.slice(0, SHOWN)).map((t) => (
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
                  <small>{[t.post.name, t.post.project.client.name, people && (everyone || t.leading) && namesOf(t, people)].filter(Boolean).join(" · ")}</small>
                  <FormatChips ids={postFormats(t.post)} />
                </span>
                <span className="home-state">
                  <StatusPill post={t.post} />
                  <small className={t.late ? "home-miss" : "home-why"}>{t.why}</small>
                </span>
              </span>
            </Link>
            {button && (
              <button type="button" className="btn sm" disabled={button.busy} aria-label={`${button.label}: ${t.text}, ${t.post.name}`} onClick={() => button.onClick(t)}>
                {button.label}
              </button>
            )}
          </li>
        ))}
      </ul>
      <More n={list.length} shown={SHOWN} every={every} onToggle={() => setEvery((v) => !v)} />
    </>
  );
}

// "for Chavi and Arjun", "for Chavi and 2 others"; nobody's when it has no team.
function namesOf(t: Todo, team: Record<string, Teammate>): string {
  const names = t.who.flatMap((id) => (team[id] ? [team[id].name.split(" ")[0]] : []));
  if (!names.length) return "nobody on it yet";
  return `for ${names.length > 2 ? `${names[0]} and ${names.length - 1} others` : names.join(" and ")}`;
}
