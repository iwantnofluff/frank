"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePresence } from "@/hooks/use-presence";
import { isComputerOnly } from "@/lib/computer-only";
import { CalendarIcon, ClientsIcon } from "./icons";
import {
  HELP_ARTICLES,
  HELP_LINK,
  HELP_CATEGORIES,
  HELP_TOPICS,
  helpArticle,
  helpVisible,
  searchHelp,
  type HelpArticle,
  type HelpBlock,
} from "@/lib/help-content";
import { BRAND } from "@/lib/brand";
import { GUIDES, startTour } from "@/lib/tour";
import { useTouring } from "@/lib/use-touring";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useClients } from "@/hooks/use-clients";
import { useProjectsOfClients } from "@/hooks/use-projects";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useIsStaff } from "@/hooks/use-is-staff";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import {
  useAskConversations,
  useDeleteAskConversation,
  useOpenAskConversation,
  useRenameAskConversation,
  type AskConversation,
} from "@/hooks/use-ask-conversations";
import { RowActionsMenu } from "@/components/ui/RowActionsMenu";
import { useTeamMembers } from "@/hooks/use-team-members";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { errorMessage } from "@/lib/errors";
import { AiErrorText } from "@/components/ai/AiErrorText";

// Help's topics (home) and Ask Frank's own start, your conversations
// (asks; direct instruction, 8 Dec 2026: its own button in the header).
type View = { kind: "home" } | { kind: "asks" } | { kind: "category"; id: string } | { kind: "article"; id: string } | { kind: "ask" };

// Things people will ask (direct instruction, 8 Dec 2026): the team's
// about their own work, each one Frank can answer from what it's given;
// a client's people about reviewing.
const TEAM_TRIES = [
  "Which posts are waiting for client approval, and which go live soonest?",
  "What have clients asked us to change this week?",
];
const CLIENT_TRIES = ["How do I approve a post?", "How do I comment on one part of an image?", "Do I need an account to review posts?"];

// Opened at Help or at Ask Frank, from the header's two buttons or Search's
// "Ask Frank: …" (a question to ask at once); `at` makes asking again count.
export interface PanelGo {
  to: "help" | "ask";
  at: number;
  question?: string;
}

function Chevron({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

// Each help topic's icon (direct instruction: in place of a "?"), taken from
// where that thing lives in Frank: the rail's Clients, the Content
// Planner's calendar, the post's Share, Frank's own mark for drafting.
// Instagram has no icon elsewhere in Frank; its camera outline is drawn in
// the same line style (docs/parity-gaps.md).
const TOPIC_ICONS: Record<string, ReactNode> = {
  "create-client": <ClientsIcon />,
  "plan-posts": <CalendarIcon />,
  "send-for-review": (
    <svg viewBox="0 0 24 24">
      <circle cx="18" cy="5" r="3" />
      <circle cx="6" cy="12" r="3" />
      <circle cx="18" cy="19" r="3" />
      <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
    </svg>
  ),
  // eslint-disable-next-line @next/next/no-img-element -- a static SVG, drawn as is
  "write-with-claude": <img src={BRAND.logomark} alt="" />,
  "connect-instagram": (
    <svg viewBox="0 0 24 24">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.5 6.5h.01" />
    </svg>
  ),
};

// A list item in short paragraphs (direct instruction: no chunky blocks);
// a blank line in its text starts the next.
// Where a help link's client and project pages are (phase147, direct
// instruction): the client and project you're in (a client's page, or a
// project's), else the sample client's, its Content Planner (project:) or
// its Project (assets:). None for a client's own people, who don't have
// those pages.
function useLinkPlaces(): { client: string | null; project: string | null; assets: string | null } {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: clients } = useClients();
  const { isStaff } = useIsStaff();
  const sample = clients?.find((c) => c.is_sample)?.id ?? null;
  const { data: sampleProjects } = useProjectsOfClients(isStaff && sample ? [sample] : []);

  if (!isStaff) return { client: null, project: null, assets: null };
  const inProject = pathname.match(/^\/projects\/([^/]+)/)?.[1];
  const project = inProject ? queryClient.getQueryData<{ client_id: string; delivery: string }>(["project", inProject]) : undefined;
  const inClient = pathname.match(/^\/clients\/([^/]+)/)?.[1] ?? project?.client_id;
  const samplePlanner = sampleProjects?.find((p) => p.delivery === "scheduled")?.id ?? null;
  const sampleAssets = sampleProjects?.find((p) => p.delivery === "continuous")?.id ?? null;
  return {
    client: inClient ?? sample,
    project: inProject && project?.delivery !== "continuous" ? inProject : samplePlanner,
    assets: inProject && project?.delivery === "continuous" ? inProject : sampleAssets,
  };
}

// Help text with its links: a link goes to that page, Help staying open
// where it is (direct instruction).
function Rich({ text, onHelp, onShow }: { text: string; onHelp?: (id: string) => void; onShow?: (id: string) => void }) {
  const router = useRouter();
  const places = useLinkPlaces();
  const { isStaff: linkStaff, isPending: linkPending } = useIsStaff();
  // On a phone a link to a page made for a computer is just its words
  // (decided directly, 6 Dec 2026).
  const phone = usePhoneScreen();
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(HELP_LINK)) {
    out.push(text.slice(at, m.index));
    const [, words, target] = m;
    // A Help topic (help:<id>) opens in the panel; a Show Me (showme:<id>)
    // starts its walkthrough (Ask Frank's answers, phase147).
    if (target.startsWith("help:") || target.startsWith("showme:")) {
      const id = target.slice(target.indexOf(":") + 1);
      const linked = helpArticle(id);
      const act = target.startsWith("help:")
        ? linked && helpVisible(linked, linkPending ? null : linkStaff)
          ? onHelp
          : undefined
        : GUIDES[id]
          ? onShow
          : undefined;
      out.push(
        act ? (
          <button key={m.index} type="button" className={target.startsWith("showme:") ? "help-link help-showlink" : "help-link"} onClick={() => act(id)}>
            {words}
          </button>
        ) : (
          words
        ),
      );
      at = m.index + m[0].length;
      continue;
    }
    const href = target.startsWith("client:")
      ? places.client && `/clients/${places.client}${target.slice(7)}`
      : target.startsWith("project:")
        ? places.project && `/projects/${places.project}`
        : target.startsWith("assets:")
          ? places.assets && `/projects/${places.assets}`
          : target.startsWith("/")
            ? target
            : null;
    out.push(
      href && !(phone && isComputerOnly(href)) ? (
        <a
          key={m.index}
          className="help-link"
          href={href}
          onClick={(e) => {
            e.preventDefault();
            router.push(href);
          }}
        >
          {words}
        </a>
      ) : (
        words
      ),
    );
    at = m.index + m[0].length;
  }
  out.push(text.slice(at));
  return <>{out}</>;
}

function Item({ text, onHelp }: { text: string; onHelp?: (id: string) => void }) {
  const parts = text.split("\n\n");
  return (
    <>
      <Rich text={parts[0]} onHelp={onHelp} />
      {parts.slice(1).map((p) => (
        <span className="li-p" key={p}>
          <Rich text={p} onHelp={onHelp} />
        </span>
      ))}
    </>
  );
}

// Ask Frank's answer as written: paragraphs, numbered steps and bullets,
// with its links.
function Answer({ text, onHelp, onShow }: { text: string; onHelp: (id: string) => void; onShow?: (id: string) => void }) {
  const groups: { kind: "p" | "ol" | "ul"; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) {
      groups.push({ kind: "p", lines: [] });
      continue;
    }
    const kind = /^\d+[.)]\s/.test(line) ? "ol" : /^[-•*]\s/.test(line) ? "ul" : "p";
    const body = kind === "ol" ? line.replace(/^\d+[.)]\s/, "") : kind === "ul" ? line.replace(/^[-•*]\s/, "") : line;
    const last = groups[groups.length - 1];
    if (last && last.kind === kind && (kind !== "p" || last.lines.length)) last.lines.push(body);
    else groups.push({ kind, lines: [body] });
  }
  return (
    <>
      {groups
        .filter((g) => g.lines.length)
        .map((g, i) =>
          g.kind === "p" ? (
            <p key={i}>
              <Rich text={g.lines.join(" ")} onHelp={onHelp} onShow={onShow} />
            </p>
          ) : (
            (() => {
              const List = g.kind;
              return (
                <List key={i}>
                  {g.lines.map((l, j) => (
                    <li key={j}>
                      <Rich text={l} onHelp={onHelp} onShow={onShow} />
                    </li>
                  ))}
                </List>
              );
            })()
          ),
        )}
    </>
  );
}

interface AskTurn {
  role: "user" | "frank";
  text: string;
  error?: boolean;
  // Answered from the workspace's data (phase203): what it's doing while it
  // looks, and that it used one of the workspace's AI requests.
  status?: string;
  counted?: boolean;
  // Answered, but not saved to the conversation (phase204): said, not hidden.
  unsaved?: boolean;
}

function Blocks({ blocks, onHelp }: { blocks: HelpBlock[]; onHelp?: (id: string) => void }) {
  return (
    <>
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "h":
            return <h3 key={i}>{b.text}</h3>;
          case "p":
            return (
              <p key={i}>
                <Rich text={b.text} onHelp={onHelp} />
              </p>
            );
          case "list":
            return (
              <ul key={i}>
                {b.items.map((t) => (
                  <li key={t}>
                    <Item text={t} onHelp={onHelp} />
                  </li>
                ))}
              </ul>
            );
          case "steps":
            return (
              <ol key={i}>
                {b.items.map((t) => (
                  <li key={t}>
                    <Item text={t} onHelp={onHelp} />
                  </li>
                ))}
              </ol>
            );
          case "mark":
            // The mark's own colours and proportions (frank-logomark.svg):
            // each line a little shorter than the one above.
            return (
              <div className="help-mark-story" key={i} aria-label="The Frank mark">
                {b.items.map((t, n) => (
                  <div className="hms-row" key={t}>
                    <span className={`hms-bar hms-${n}`} aria-hidden="true" />
                    <span className="hms-t">{t}</span>
                  </div>
                ))}
              </div>
            );
          case "note":
            return (
              <div className="help-note" key={i}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 3l9.5 17h-19z" />
                  <path d="M12 10v4M12 17.2v.01" />
                </svg>
                <p>
                  <b>Note:</b> <Rich text={b.text} onHelp={onHelp} />
                </p>
              </div>
            );
        }
      })}
    </>
  );
}

function ArticleRow({ a, onOpen }: { a: HelpArticle; onOpen: () => void }) {
  return (
    <button type="button" className="help-row" onClick={onOpen}>
      <b>{a.title}</b>
      <span>{a.summary}</span>
    </button>
  );
}

// Help (direct instruction, after Slack's): a panel from the right, opened
// from the "?" in the header. Its home has a search, the topics most people
// need, and the categories at its foot; a category lists its articles, an
// article reads like Slack's, with Back to where you came from. It slides
// in and out with the menus' motion (hooks/use-presence.ts).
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

export function HelpPanel({
  open,
  onClose,
  startAt,
  go,
}: {
  open: boolean;
  onClose: () => void;
  // An article to open at, asked for from elsewhere; `at` makes asking for
  // the same one again count.
  startAt?: { id: string; at: number } | null;
  go?: PanelGo | null;
}) {
  const pop = usePresence(open);
  const [history, setHistory] = useState<View[]>([{ kind: "home" }]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  if (startAt && startAt.at !== startedAt && helpArticle(startAt.id)) {
    setStartedAt(startAt.at);
    setHistory([{ kind: "home" }, { kind: "article", id: startAt.id }]);
  }
  // Help or Ask Frank, as its button says; a conversation already open
  // stays open when Ask Frank's button opens it again.
  const [wentAt, setWentAt] = useState<number | null>(null);
  if (go && go.at !== wentAt) {
    setWentAt(go.at);
    if (go.to === "help") setHistory([{ kind: "home" }]);
    else if (go.question) setHistory([{ kind: "asks" }]);
    else setHistory((h) => (h[h.length - 1]?.kind === "ask" ? [{ kind: "asks" }, { kind: "ask" }] : [{ kind: "asks" }]));
  }
  const [query, setQuery] = useState("");
  const body = useRef<HTMLDivElement>(null);
  const view = history[history.length - 1];

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      // Not while a walkthrough runs, whose Escape ends it (or closes what
      // it opened), Help staying where it is.
      if (!e.isTrusted || document.querySelector(".tour")) return;
      if (e.key === "Escape" && !document.querySelector(".scrim:not(.closing)")) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Each new view starts at its top.
  useEffect(() => {
    body.current?.scrollTo({ top: 0 });
  }, [history.length]);

  // Show Me (phase147): the team's, on a computer, where there's something
  // to show.
  const { isStaff, isPending: staffPending } = useIsStaff();
  const phone = usePhoneScreen();
  const canShow = isStaff && !staffPending && !phone;
  const touring = useTouring();

  // Ask Frank (phase147, direct instruction): a conversation for this visit
  // only, answered as it's written.
  const { data: agency } = useMyAgency();
  // A workspace from before samples gets its (hidden) one when Ask Frank
  // first opens, so its links to a client or project have somewhere to go,
  // as Frank Tour makes it (phase146). Once, here, not per link.
  const queryClient = useQueryClient();
  const { data: clients } = useClients();
  const hasSample = !!clients?.some((c) => c.is_sample);
  const madeFor = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !isStaff || !clients || hasSample || !agency?.agencyId || madeFor.current === agency.agencyId) return;
    madeFor.current = agency.agencyId;
    void fetch("/api/sample/ensure", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agencyId: agency.agencyId }),
    }).then((res) => {
      if (res.ok) void queryClient.invalidateQueries({ queryKey: ["clients"] });
    });
  }, [open, isStaff, clients, hasSample, agency?.agencyId, queryClient]);
  const pathname = usePathname();
  const [turns, setTurns] = useState<AskTurn[]>([]);
  // The saved conversation on screen (phase204, decided directly 7 Dec
  // 2026): null until the first answer saves a new one.
  const [convo, setConvo] = useState<{ id: string; title: string } | null>(null);
  const { data: conversations } = useAskConversations(agency?.agencyId, open);
  const openConvo = useOpenAskConversation();
  const renameConvo = useRenameAskConversation();
  const deleteConvo = useDeleteAskConversation();
  const [renaming, setRenaming] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<AskConversation | null>(null);
  const [allConvos, setAllConvos] = useState(false);
  const askBox = useRef<HTMLTextAreaElement>(null);
  // What to ask, put in the box to send or change (direct instruction, 8
  // Dec 2026): the team's about their work, one naming a teammate.
  const { data: members } = useTeamMembers(open && isStaff && !staffPending ? agency?.agencyId : undefined);
  const teammates = (members ?? []).filter((m) => m.accepted_at && !m.removed_at && m.user?.name).map((m) => m.user!.name);
  // The teammate picked shows in its sentence first; the sentence is then
  // picked like the others (direct instruction, 8 Dec 2026).
  const [who, setWho] = useState("");
  const whoQuestion = (name: string) => `What is ${name} working on, and what's waiting on them?`;
  const suggest = (question: string) => {
    setDraft(question);
    requestAnimationFrame(() => askBox.current?.focus());
  };
  function startNew() {
    setTurns([]);
    setConvo(null);
    setRenaming(null);
  }
  async function reopen(c: AskConversation) {
    const messages = await openConvo.mutateAsync(c.id).catch(() => null);
    if (!messages) return;
    setTurns(messages.map((m) => ({ role: m.role, text: m.body, counted: m.counted })));
    setConvo({ id: c.id, title: c.title });
    setRenaming(null);
    setHistory((h) => [...h, { kind: "ask" }]);
  }
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    if (view.kind === "ask") body.current?.scrollTo({ top: body.current.scrollHeight });
  }, [turns, view.kind]);
  async function ask(asked?: string) {
    const question = (asked ?? draft).trim();
    if (!question || asking || !agency?.agencyId) return;
    // Asked from anywhere but a conversation, or from Search: a new one.
    const fresh = asked !== undefined || view.kind !== "ask";
    const into = fresh ? null : convo;
    if (fresh) startNew();
    setTurns((t) => [...(fresh ? [] : t), { role: "user", text: question }, { role: "frank", text: "" }]);
    if (asked === undefined) setDraft("");
    setAsking(true);
    if (fresh || view.kind !== "ask") setHistory((h) => [...h.filter((v) => v.kind !== "ask"), { kind: "ask" }]);
    const answer = (text: string, error = false, extra: Partial<AskTurn> = {}) =>
      setTurns((t) => [...t.slice(0, -1), { role: "frank", text, error, ...extra }]);
    try {
      const res = await fetch("/api/ai/ask-frank", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agencyId: agency.agencyId,
          question,
          conversationId: into?.id,
          path: pathname,
          // "Today" is theirs, for a question about the workspace's data.
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        answer(data.error ?? "Frank couldn't answer just now. Try again in a moment.", true);
        return;
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let text = "";
      let unsaved = false;
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as { type: string; text?: string; error?: string; counted?: boolean; id?: string; title?: string };
          if (event.type === "conversation" && event.id) setConvo({ id: event.id, title: event.title ?? "" });
          else if (event.type === "unsaved") unsaved = true;
          else if (event.type === "status") answer("", false, { status: event.text });
          else if (event.type === "text") {
            text += event.text ?? "";
            answer(text);
          } else if (event.type === "done") answer(event.text ?? text, false, { counted: event.counted, unsaved });
          else if (event.type === "error") answer(event.error ?? "Frank couldn't answer just now.", true);
        }
      }
    } catch {
      answer("Frank couldn't answer just now. Try again in a moment.", true);
    } finally {
      setAsking(false);
      void queryClient.invalidateQueries({ queryKey: ["ask-conversations"] });
    }
  }

  // Search's "Ask Frank: …", asked once Frank knows the workspace.
  const askedAt = useRef<number | null>(null);
  useEffect(() => {
    if (!go?.question || askedAt.current === go.at || !agency?.agencyId) return;
    askedAt.current = go.at;
    void ask(go.question);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per Search question
  }, [go?.at, agency?.agencyId]);

  if (!pop.shown) return null;

  const push = (v: View) => setHistory((h) => [...h, v]);
  const back = () => setHistory((h) => (h.length > 1 ? h.slice(0, -1) : h));
  // Which articles are theirs: the team's or a client's (helpVisible).
  const known = staffPending ? null : isStaff;
  const results = searchHelp(query, known);
  const article = view.kind === "article" ? helpArticle(view.id) : null;
  const category = view.kind === "category" ? HELP_CATEGORIES.find((c) => c.id === view.id) : null;

  return (
    <aside
      // Out of sight while Frank Tour or a Show Me runs, not closed: it comes
      // back on the same topic, scrolled where it was (direct instruction).
      className={`helppanel${pop.isOpen ? " is-open" : ""}${touring ? " stepaside" : ""}`}
      aria-label="Ask Frank"
      aria-hidden={touring || undefined}
    >
      <div className="help-h">
        {history.length > 1 && (
          <button type="button" className="help-ib" aria-label="Back" onClick={back}>
            <Chevron d="M15 18l-6-6 6-6" />
          </button>
        )}
        {/* The windows' logomark, before the title (direct instruction). */}
        {/* eslint-disable-next-line @next/next/no-img-element -- a static SVG */}
        <img className="help-mark" src={BRAND.logomark} alt="" aria-hidden="true" />
        <b>{view.kind === "asks" || view.kind === "ask" ? "Ask Frank" : "Help"}</b>
        <button type="button" className="help-ib" aria-label="Close Ask Frank" onClick={onClose}>
          <Chevron d="M18 6L6 18M6 6l12 12" />
        </button>
      </div>

      <div className="help-b" ref={body}>
        {/* Ask Frank's own start (direct instruction, 8 Dec 2026): what to
            ask, then your conversations, newest first (phase204). */}
        {view.kind === "asks" && (
          <div className="ask-home">
            {/* The header names it; no title again (direct instruction, 8 Dec 2026). */}
            <p className="ask-intro">
              {known
                ? "Ask how to do something in Frank, or about your team, clients, projects and posts."
                : "Ask how to do something in Frank."}
            </p>
            <p className="help-k">Try Asking</p>
            <div className="ask-tries">
              {(known ? TEAM_TRIES : CLIENT_TRIES).map((q) => (
                <button type="button" className="ask-try" key={q} onClick={() => suggest(q)}>
                  {q}
                </button>
              ))}
              {/* A teammate's name, picked from the team (direct instruction). */}
              {known && teammates.length > 0 && (
                <div
                  className={`ask-try ask-try-who${who ? "" : " unpicked"}`}
                  role="button"
                  tabIndex={0}
                  aria-label={who ? whoQuestion(who) : "What is a teammate working on? Choose a name first"}
                  onClick={(e) => {
                    if ((e.target as HTMLElement).closest("select")) return;
                    if (who) suggest(whoQuestion(who));
                    else (e.currentTarget.querySelector("select") as HTMLSelectElement | null)?.focus();
                  }}
                  onKeyDown={(e) => {
                    if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) {
                      e.preventDefault();
                      if (who) suggest(whoQuestion(who));
                    }
                  }}
                >
                  What is{" "}
                  <select aria-label="Pick a teammate" value={who} onChange={(e) => setWho(e.target.value)}>
                    <option value="">a teammate</option>
                    {teammates.map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>{" "}
                  working on, and what&rsquo;s waiting on them?
                </div>
              )}
            </div>
            {/* Your conversations, newest first (phase204). */}
            {!conversations?.length ? (
              <p className="help-none ask-none">No conversations yet. Ask below to start one.</p>
            ) : (
              <>
                <p className="help-k">Your Conversations</p>
                <div className="ask-convos" role="list" aria-label="Your conversations">
                  {(allConvos ? conversations : conversations.slice(0, 5)).map((c) => (
                    <div className="ask-convo-row" role="listitem" key={c.id}>
                      {renaming === c.id ? (
                        <TitleInput
                          value={c.title}
                          label={`New name for ${c.title}`}
                          onDone={(title) => {
                            setRenaming(null);
                            if (title && title !== c.title) renameConvo.mutate({ id: c.id, title });
                          }}
                        />
                      ) : (
                        <button type="button" className="ask-convo-open" onClick={() => void reopen(c)}>
                          <b>{c.title}</b>
                          <span>{whenLabel(c.updated_at)}</span>
                        </button>
                      )}
                      <RowActionsMenu
                        title={`Options for ${c.title}`}
                        items={[
                          { label: "Rename", onClick: () => setRenaming(c.id) },
                          { label: "Delete", tone: "danger", onClick: () => setDeleting(c) },
                        ]}
                      />
                    </div>
                  ))}
                </div>
                {conversations.length > 5 && (
                  <button type="button" className="help-link ask-convos-more" onClick={() => setAllConvos((v) => !v)}>
                    {allConvos ? "Show Fewer" : `Show All ${conversations.length}`}
                  </button>
                )}
                {(renameConvo.error || openConvo.error) && (
                  <p className="autherr">{errorMessage(renameConvo.error ?? openConvo.error, "Couldn't do that")}</p>
                )}
              </>
            )}
          </div>
        )}

        {view.kind === "home" && (
          <>
            {/* As Ask Frank's start has (direct instruction, 8 Dec 2026). */}
            <p className="ask-intro">Find out how to do something in Frank: search the topics, or browse them below.</p>
            <p className="help-k">Find Answers Quickly</p>
            <label className="help-search">
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-4-4" />
              </svg>
              <input
                type="search"
                placeholder="Search topics"
                aria-label="Search topics"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>

            {query.trim() ? (
              <div className="help-list">
                {results.length === 0 ? (
                  <p className="help-none">Nothing matches that yet. Try fewer words.</p>
                ) : (
                  results.map((a) => <ArticleRow key={a.id} a={a} onOpen={() => push({ kind: "article", id: a.id })} />)
                )}
              </div>
            ) : (
              <>
                <p className="help-k">Explore Topics</p>
                <div className="help-topics">
                  {HELP_TOPICS.map((id) => {
                    const a = helpArticle(id);
                    return a ? (
                      <button type="button" className="help-topic" key={id} onClick={() => push({ kind: "article", id })}>
                        <span className="help-topic-ic" aria-hidden="true">
                          {TOPIC_ICONS[id] ?? "?"}
                        </span>
                        <b>{a.title}</b>
                      </button>
                    ) : null;
                  })}
                </div>

                <p className="help-k">Categories</p>
                <div className="help-cats">
                  {HELP_CATEGORIES.map((c) => (
                    <button type="button" className="help-cat" key={c.id} onClick={() => push({ kind: "category", id: c.id })}>
                      {c.label}
                      <Chevron d="M5 12h14M13 6l6 6-6 6" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {category && (
          <>
            <h2 className="help-title">{category.label}</h2>
            {canShow && HELP_ARTICLES.some((a) => a.category === category.id && helpVisible(a, known) && GUIDES[a.id]) && (
              <ShowMe label={`Show me ${category.label}`} onClick={() => startTour({ category: category.id })} />
            )}
            <div className="help-list">
              {HELP_ARTICLES.filter((a) => a.category === category.id && helpVisible(a, known)).map((a) => (
                <ArticleRow key={a.id} a={a} onOpen={() => push({ kind: "article", id: a.id })} />
              ))}
            </div>
          </>
        )}

        {article && (
          <article className="help-article">
            <h2 className="help-title">{article.title}</h2>
            <Blocks blocks={article.blocks} onHelp={(id) => push({ kind: "article", id })} />
            {/* Under the topic's text (direct instruction). */}
            {canShow && GUIDES[article.id] && (
              <ShowMe label={`Show me ${article.title}`} onClick={() => startTour({ guide: article.id })} />
            )}
          </article>
        )}

        {view.kind === "ask" && (
          <div className="ask-convo" aria-live="polite">
            {/* Its name with its ••• at the right, New Conversation under it
                (direct instruction, 8 Dec 2026). */}
            <div className="ask-convo-h">
              {convo && renaming === convo.id ? (
                <TitleInput
                  value={convo.title}
                  label="New name for this conversation"
                  onDone={(title) => {
                    setRenaming(null);
                    if (title && title !== convo.title) {
                      const was = convo.title;
                      setConvo({ ...convo, title });
                      renameConvo.mutate({ id: convo.id, title }, { onError: () => setConvo((c) => (c ? { ...c, title: was } : c)) });
                    }
                  }}
                />
              ) : (
                <h2 className="help-title">{convo?.title ?? "New Conversation"}</h2>
              )}
              {convo && renaming !== convo.id && (
                <RowActionsMenu
                  title="Conversation options"
                  items={[
                    { label: "Rename", onClick: () => setRenaming(convo.id) },
                    { label: "Delete", tone: "danger", onClick: () => setDeleting({ id: convo.id, title: convo.title, updated_at: "" }) },
                  ]}
                />
              )}
            </div>
            {turns.length > 0 && (
              <button type="button" className="btn sm ask-new" disabled={asking} onClick={startNew}>
                New Conversation
              </button>
            )}
            {turns.map((t, i) =>
              t.role === "user" ? (
                <p className="ask-q" key={i}>
                  {t.text}
                </p>
              ) : (
                <div className={`ask-a${t.error ? " err" : ""}`} key={i}>
                  {t.text ? (
                    t.error ? (
                      <p>
                        <AiErrorText text={t.text} />
                      </p>
                    ) : (
                      <>
                        <Answer
                          text={t.text}
                          onHelp={(id) => push({ kind: "article", id })}
                          onShow={canShow ? (id) => startTour({ guide: id }) : undefined}
                        />
                        {t.counted && <p className="ask-used">Used 1 of your workspace&rsquo;s AI requests</p>}
                        {t.unsaved && <p className="ask-used">Couldn&rsquo;t save this to the conversation, so it won&rsquo;t be here when you come back to it.</p>}
                      </>
                    )
                  ) : (
                    <p className="ask-wait ai-working">{t.status ?? "Frank is thinking…"}</p>
                  )}
                </div>
              ),
            )}
          </div>
        )}
      </div>

      {/* Ask Frank anything (direct instruction), under everything else;
          Ask Frank's alone, not Help's (direct instruction, 8 Dec 2026). */}
      {(view.kind === "asks" || view.kind === "ask") && (
      <form
        className="ask-f"
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
      >
        <textarea
          ref={askBox}
          rows={1}
          // Carrying on, it says so (direct instruction, 8 Dec 2026).
          placeholder={view.kind === "ask" && turns.length ? "Continue discussing with Frank" : "Ask Frank anything"}
          aria-label="Ask Frank anything"
          value={draft}
          maxLength={1000}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void ask();
            }
          }}
        />
        <button type="submit" className="btn sm primary" disabled={!draft.trim() || asking || !agency}>
          {asking ? "…" : "Ask"}
        </button>
        {/* Under the box, shorter (direct instruction, 8 Dec 2026). */}
        {view.kind === "ask" && (
          <p className="ask-note">
            {known ? "Answers come from Help and your workspace's work." : "Answers come from Help."} Frank can get things wrong, so check anything important.
          </p>
        )}
      </form>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.title}?`}
          message="Its questions and answers are deleted for good."
          confirmLabel="Delete"
          pendingLabel="Deleting…"
          isPending={deleteConvo.isPending}
          error={deleteConvo.error}
          errorFallback="Couldn't delete it"
          tone="danger"
          onConfirm={() =>
            deleteConvo.mutate(deleting.id, {
              onSuccess: () => {
                if (convo?.id === deleting.id) {
                  startNew();
                  setHistory((h) => (h[h.length - 1]?.kind === "ask" ? h.slice(0, -1) : h));
                }
                setDeleting(null);
              },
            })
          }
          onClose={() => {
            deleteConvo.reset();
            setDeleting(null);
          }}
        />
      )}
    </aside>
  );
}

// A conversation's name, edited in place: saved on Enter or leaving it,
// put back on Escape.
function TitleInput({ value, label, onDone }: { value: string; label: string; onDone: (title: string | null) => void }) {
  const [draft, setDraft] = useState(value);
  const done = useRef(false);
  const finish = (title: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(title);
  };
  return (
    <input
      className="bin one ask-title-in"
      autoFocus
      aria-label={label}
      value={draft}
      maxLength={120}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => finish(draft.trim() || null)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(draft.trim() || null);
        if (e.key === "Escape") {
          e.stopPropagation();
          finish(null);
        }
      }}
    />
  );
}

// When a conversation was last used: its day and time, "8 Dec, 08:28"
// (direct instruction, 8 Dec 2026), with the year when it isn't this one.
function whenLabel(iso: string): string {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
  const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return `${day}, ${time}`;
}

// Help's Show Me (phase147, direct instruction): the topic's or category's
// walkthrough, in Frank Tour's look, on the sample client.
function ShowMe({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="help-showme">
      <button type="button" className="btn sm primary" aria-label={label} onClick={onClick}>
        Show Me
      </button>
      <span>A short walkthrough, on your sample client.</span>
    </div>
  );
}
