"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import Loading from "@/app/(app)/home/loading";
import { hrefOf } from "@/components/app-shell/MentionPop";
import type { NotifiedPost } from "@/components/app-shell/NotificationPreview";
import { ClientStarButton, StarButton } from "@/components/project/StarButton";
import { WhoFrom } from "@/components/ui/WhoFrom";
import { useAvatarUrls } from "@/hooks/use-avatar-urls";
import { useClients } from "@/hooks/use-clients";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useClientFeedback, useHomePosts, useHomeProjects, usePostContent, useReviewSentAt } from "@/hooks/use-home";
import { useMyAgency } from "@/hooks/use-my-agency";
import { useMyFirstName, useMyProfile } from "@/hooks/use-my-profile";
import { useMarkNotificationsRead, useNotifications, type NotificationRow } from "@/hooks/use-notifications";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { usePostHover } from "@/hooks/use-post-hover";
import { useStarredClients } from "@/hooks/use-starred-clients";
import { useStarredProjects } from "@/hooks/use-starred-projects";
import { useStarted } from "@/hooks/use-started";
import { errorMessage } from "@/lib/errors";
import { formatsLabel, postFormats } from "@/lib/formats";
import { addressed, pickGreeting } from "@/lib/greetings";
import {
  averageWait, dueOf, duePosts, feedbackOn, finished, mine, missingContent, missingText, needsAttention, NEXT_DAYS, onTime, readyToCheck, waitingPosts, weekAhead,
  type ClientFeedback, type HomePost,
} from "@/lib/home";
import { viaText } from "@/lib/comment-for-client";
import { initials } from "@/lib/initials";
import { seesAllClients } from "@/lib/roles";
import { exceptionLabel, stageColor, stageLabel } from "@/lib/stage-labels";
import { useHomeStore } from "@/store/home-store";

const PostPreview = dynamic(() => import("@/components/app-shell/NotificationPreview").then((m) => m.NotificationPreview), { ssr: false });

// How many of a list show before Show All.
const SHOWN = 6;
const SHOWN_IN_DAY = 3;
// A comment is three or four lines, not two.
const SHOWN_SAID = 4;

const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function HomePage() {
  return useStarted() ? <StartedPage /> : <Loading />;
}

type Due = "overdue" | "today" | "next" | "missed";

// The team's Dashboard (/home; Clients is /dashboard; decided directly, 27 Dec 2026): what needs you today.
// Yours, or everyone's you can see: an Owner or Admin is often on no post.
function StartedPage() {
  const { data: user } = useCurrentUser();
  const { data: agency } = useMyAgency();
  const { data: posts, error } = useHomePosts();
  const { data: sentAt, error: sentError } = useReviewSentAt();
  const { data: content, error: contentError } = usePostContent();
  const { data: feedback, error: feedbackError } = useClientFeedback();
  const { isPending: profilePending } = useMyProfile();
  const firstName = useMyFirstName();
  const greeting = user && !profilePending ? addressed(firstName, pickGreeting(user.last_sign_in_at ?? user.id)) : null;

  const picked = useHomeStore((s) => s.scope);
  const setScope = useHomeStore((s) => s.setScope);
  const yours = useMemo(() => (posts && user ? mine(posts, user.id) : []), [posts, user]);
  const scope = picked ?? (yours.some((p) => !finished(p)) ? "mine" : "all");

  // The time it was worked out for, once per reading of the posts.
  const view = useMemo(() => {
    if (!posts) return null;
    const now = new Date();
    const list = scope === "mine" ? yours : posts;
    const due = duePosts(list, now);
    return {
      now,
      due,
      attention: content ? needsAttention(due, content) : null,
      feedback: feedback ? feedbackOn(list, feedback) : null,
      check: readyToCheck(list),
      waiting: sentAt ? waitingPosts(list, sentAt, now) : null,
      thisMonth: onTime(list, now, now),
      lastMonth: onTime(list, new Date(now.getFullYear(), now.getMonth() - 1, 1), now),
      week: weekAhead(list, now),
    };
  }, [posts, yours, scope, sentAt, content, feedback]);

  const [pickedDue, setPickedDue] = useState<Due | null>(null);
  const due: Due = pickedDue ?? (["overdue", "today", "next"] as const).find((k) => view?.due[k].length) ?? "next";
  const postsBox = useRef<HTMLElement>(null);
  const waitingBox = useRef<HTMLElement>(null);
  const [review, setReview] = useState<"client" | "check">("client");
  const show = (box: typeof postsBox, tab?: Due) => {
    if (tab) setPickedDue(tab);
    if (box === waitingBox) setReview("client");
    box.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };

  // One preview on hover for every list on the page.
  const phone = usePhoneScreen();
  const { hover, pointed, hold, enter, leave, close } = usePostHover<NotifiedPost>();
  const onHover: Hover = { enter: (p, el) => !phone && enter(p as unknown as NotifiedPost, el), leave, close };

  const lists = view && { ...view.due, missed: view.thisMonth.missed };
  const shownPosts = useMemo(
    () => (view && lists ? [...lists[due], ...(view.attention ?? []), ...view.check, ...(view.feedback ?? []).map((f) => f.post), ...(view.waiting ?? []).map((w) => w.post), ...view.week.flatMap((d) => d.posts)] : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- lists is view's
    [view, due],
  );
  const wait = view?.waiting ? averageWait(view.waiting) : null;
  const last = view?.lastMonth.share;

  return (
    <div className="pad home">
      <div className="home-top">
        <div>
          <h1 className="h1 phone-hide">Dashboard</h1>
          <p className="sub greeting">{greeting ?? "\u00a0"}</p>
        </div>
        <div className="tray" role="group" aria-label="Whose posts">
          <button type="button" aria-pressed={scope === "mine"} onClick={() => setScope("mine")}>
            Mine
          </button>
          <button type="button" aria-pressed={scope === "all"} onClick={() => setScope("all")}>
            Everyone&rsquo;s
          </button>
        </div>
      </div>

      {(error || sentError || contentError || feedbackError) && (
        <p className="autherr" role="alert">
          {errorMessage(error ?? sentError ?? contentError ?? feedbackError, "Couldn't load your posts")}
        </p>
      )}

      <div className="stats home-stats">
        <Stat n={view?.due.overdue.length} label="Overdue" note="Past their date, not approved" bad onClick={() => show(postsBox, "overdue")} />
        <Stat
          n={view && view.due.today.length + view.due.next.length}
          label="Due Soon"
          note={view ? `${view.due.today.length} today, ${view.due.next.length} in the next ${NEXT_DAYS} days` : "\u00a0"}
          onClick={() => show(postsBox, view?.due.today.length ? "today" : "next")}
        />
        <Stat
          n={view?.waiting?.length}
          label="With the Client"
          note={wait === null ? "Sent for their review" : wait === 0 ? "Under a day on average" : `${plural(wait, "day")} on average`}
          onClick={() => show(waitingBox)}
        />
        <Stat
          n={view && (view.thisMonth.share === null ? "—" : `${Math.round(view.thisMonth.share * 100)}%`)}
          label="Approved on Time"
          note={last == null ? "This month" : `This month; ${Math.round(last * 100)}% last month`}
          onClick={() => show(postsBox, "missed")}
        />
      </div>

      <div className="home-cols">
        <Block
          title={scope === "mine" ? "My Posts" : "Posts"}
          boxRef={postsBox}
          side={
            <div className="tray" role="group" aria-label="Which posts">
              {(
                [
                  ["overdue", "Overdue"],
                  ["today", "Today"],
                  ["next", `Next ${NEXT_DAYS} Days`],
                  ["missed", "Missed This Month"],
                ] as const
              ).map(([k, label]) => (
                <button key={k} type="button" aria-pressed={due === k} onClick={() => setPickedDue(k)}>
                  {label}
                  {lists && <span className="home-n">{lists[k].length}</span>}
                </button>
              ))}
            </div>
          }
        >
          <PostList
            key={`${scope}-${due}`}
            posts={lists?.[due]}
            hover={onHover}
            side={(p) => <span className={due === "overdue" || due === "missed" ? "home-late" : undefined}>{dayMonth(dueOf(p)!)}</span>}
            empty={
              due === "missed"
                ? "Every post due so far this month was approved on time."
                : due === "overdue"
                  ? "Nothing overdue."
                  : due === "today"
                    ? "Nothing else due today."
                    : `Nothing due in the next ${NEXT_DAYS} days.`
            }
          />
        </Block>

        <Places yours={yours} scope={scope} unrestricted={seesAllClients(agency?.membership.role)} />

        <Block title="Needs Attention" sub={`Due in the next ${NEXT_DAYS} days, with artwork or copy still missing.`}>
          <PostList
            key={scope}
            posts={view?.attention ?? undefined}
            hover={onHover}
            noStage
            note={(p) => missingText(missingContent(p, content?.[p.id]))}
            side={(p) => dayMonth(dueOf(p)!)}
            empty={`Everything due in the next ${NEXT_DAYS} days has its artwork and copy.`}
          />
        </Block>

        <Feedback key={`feedback-${scope}`} list={view?.feedback} hover={onHover} />

        <Block
          title="In Review"
          sub={review === "client" ? "Sent for the client’s review and not approved yet, longest wait first." : "In Internal Review, for your team to check, soonest due first."}
          boxRef={waitingBox}
          side={
            <div className="tray" role="group" aria-label="Whose review">
              <button type="button" aria-pressed={review === "client"} onClick={() => setReview("client")}>
                With the Client
                {view?.waiting && <span className="home-n">{view.waiting.length}</span>}
              </button>
              <button type="button" aria-pressed={review === "check"} onClick={() => setReview("check")}>
                Ready to Check
                {view && <span className="home-n">{view.check.length}</span>}
              </button>
            </div>
          }
        >
          {review === "client" ? (
            <PostList
              key={scope}
              posts={view?.waiting?.map((w) => w.post)}
              hover={onHover}
              noStage
              side={(p) => {
                const days = view?.waiting?.find((w) => w.post.id === p.id)?.days;
                return days == null ? "—" : days === 0 ? "Sent today" : plural(days, "day");
              }}
              empty="Nothing is with a client."
            />
          ) : (
            <PostList
              key={`check-${scope}`}
              posts={view?.check}
              hover={onHover}
              note={(p) => missingText(missingContent(p, content?.[p.id]))}
              side={(p) => (dueOf(p) ? dayMonth(dueOf(p)!) : "No date")}
              empty="Nothing is waiting for your team to check."
            />
          )}
        </Block>

        <Mentions />
      </div>

      <Block title="Going Live" sub={`Today and the ${NEXT_DAYS - 1} days after.`}>
        <div className="home-week">
          {(view?.week ?? []).map(({ day, posts: onDay }, i) => (
            <Day key={day.getTime()} day={day} today={i === 0} posts={onDay} hover={onHover} />
          ))}
        </div>
      </Block>

      {!phone && view && (
        <PostPreview posts={shownPosts as unknown as NotifiedPost[]} pointed={pointed} hover={hover} onMouseEnter={hold} onMouseLeave={leave} />
      )}
    </div>
  );
}

// A count that opens the list behind it.
function Stat({ n, label, note, bad, onClick }: { n: number | string | null | undefined; label: string; note: string; bad?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="stat" onClick={onClick}>
      <span className={`n${bad && !!n ? " home-late" : ""}`}>{n ?? "…"}</span>
      <b>{label}</b>
      <small>{note}</small>
    </button>
  );
}

function Block({ title, sub, side, boxRef, children }: { title: string; sub?: string; side?: ReactNode; boxRef?: React.Ref<HTMLElement>; children: ReactNode }) {
  return (
    <section className="home-block" ref={boxRef} aria-label={title}>
      <div className="home-block-h">
        <h2>{title}</h2>
        {side}
      </div>
      {sub && <p className="sub">{sub}</p>}
      {children}
    </section>
  );
}

interface Hover {
  enter: (p: HomePost, el: HTMLElement) => void;
  leave: () => void;
  close: () => void;
}

const stageOf = (p: HomePost) => (p.exception ? exceptionLabel(p.exception) : (p.status?.label ?? stageLabel(p.stage, p.project.delivery)));

interface PostListProps {
  posts: HomePost[] | undefined;
  side: (p: HomePost) => ReactNode;
  // Said in red, as Pending is, after its client and project: what it's missing.
  note?: (p: HomePost) => string | null;
  empty: string;
  noStage?: boolean;
  hover: Hover;
}

function PostList({ posts, side, note, empty, noStage, hover }: PostListProps) {
  const [every, setEvery] = useState(false);
  if (!posts) return <p className="home-empty">…</p>;
  if (!posts.length) return <p className="home-empty">{empty}</p>;
  return (
    <>
      <ul className="home-list">
        {(every ? posts : posts.slice(0, SHOWN)).map((p) => (
          <li key={p.id}>
            <Link
              href={`/creatives/${p.id}`}
              prefetch={false}
              onMouseEnter={(e) => hover.enter(p, e.currentTarget.querySelector<HTMLElement>("b")!)}
              onMouseLeave={hover.leave}
              onClick={hover.close}
            >
              <span className="home-what">
                <b>{p.name}</b>
                <small>{[p.project.client.name, p.project.name, formatsLabel(postFormats(p))].filter(Boolean).join(" · ")}</small>
                {note?.(p) && <small className="home-miss">{note(p)}</small>}
              </span>
              {!noStage && (
                <span className="stg" style={{ background: stageColor(p.stage, p.exception) }}>
                  {stageOf(p)}
                </span>
              )}
              <span className="home-side">{side(p)}</span>
            </Link>
          </li>
        ))}
      </ul>
      <More n={posts.length} shown={SHOWN} every={every} onToggle={() => setEvery((v) => !v)} />
    </>
  );
}

function More({ n, shown, every, onToggle }: { n: number; shown: number; every: boolean; onToggle: () => void }) {
  if (n <= shown) return null;
  return (
    <button type="button" className="btn sm home-more" onClick={onToggle}>
      {every ? "Show Fewer" : `Show All ${n}`}
    </button>
  );
}

function Day({ day, today, posts, hover }: { day: Date; today: boolean; posts: HomePost[]; hover: Hover }) {
  const [every, setEvery] = useState(false);
  return (
    <div className={`home-day${today ? " today" : ""}`}>
      <div className="home-day-h">
        <b>{today ? "Today" : day.toLocaleDateString("en-GB", { weekday: "short" })}</b> {day.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
      </div>
      {(every ? posts : posts.slice(0, SHOWN_IN_DAY)).map((p) => (
        <Link
          key={p.id}
          href={`/creatives/${p.id}`}
          prefetch={false}
          className="home-chip"
          style={{ borderLeftColor: stageColor(p.stage, p.exception) }}
          title={stageOf(p)}
          onMouseEnter={(e) => hover.enter(p, e.currentTarget)}
          onMouseLeave={hover.leave}
          onClick={hover.close}
        >
          <b>{p.name}</b>
          <small>{p.project.client.name}</small>
        </Link>
      ))}
      {!posts.length && <p className="home-none">Nothing planned</p>}
      {posts.length > SHOWN_IN_DAY && (
        <button type="button" className="linkbtn" onClick={() => setEvery((v) => !v)}>
          {every ? "Show fewer" : `${posts.length - SHOWN_IN_DAY} more`}
        </button>
      )}
    </div>
  );
}

// The client's comments nobody has resolved yet: the ones still waiting for
// an answer first. Opens the post at the comment, where it's resolved.
function Feedback({ list, hover }: { list: { post: HomePost; said: ClientFeedback }[] | null | undefined; hover: Hover }) {
  const [every, setEvery] = useState(false);
  return (
    <Block title="Client Feedback" sub="Comments not resolved yet, oldest first.">
      {!list ? (
        <p className="home-empty">…</p>
      ) : !list.length ? (
        <p className="home-empty">No client comments to deal with.</p>
      ) : (
        <>
          <ul className="home-list">
            {(every ? list : list.slice(0, SHOWN_SAID)).map(({ post, said }) => (
              <li key={said.commentId}>
                <Link
                  href={`/creatives/${post.id}?comment=${said.commentId}`}
                  prefetch={false}
                  onMouseEnter={(e) => hover.enter(post, e.currentTarget.querySelector<HTMLElement>(".home-on")!)}
                  onMouseLeave={hover.leave}
                  onClick={hover.close}
                >
                  <span className="home-what">
                    <span className="home-who">
                      <WhoFrom name={said.who} from={post.project.client.name} via={said.loggedBy ? viaText(said.loggedBy, said.source) : null} />
                    </span>
                    <span className="home-said">{said.body}</span>
                    <small className="home-on">
                      {post.name} · {dayMonth(new Date(said.at))}
                      {said.replied && " · Replied"}
                    </small>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <More n={list.length} shown={SHOWN_SAID} every={every} onToggle={() => setEvery((v) => !v)} />
        </>
      )}
    </Block>
  );
}

// Your unread mentions, in posts and Discussions; opening one reads it, as
// from the bell.
function Mentions() {
  const { data, error } = useNotifications();
  const read = useMarkNotificationsRead();
  const [every, setEvery] = useState(false);
  const unread = data?.filter((n) => !n.read_at && hrefOf(n) !== null);
  const parts = (n: NotificationRow) =>
    n.kind === "comment_mention"
      ? { who: { name: n.comment!.who, from: n.comment!.from, via: n.comment!.via }, body: n.comment!.body, where: n.creative!.name }
      : { who: { name: n.mention!.who, from: n.mention!.from }, body: n.mention!.body, where: `${n.mention!.project.name}’s Discussion` };
  return (
    <Block title="Mentions" sub="The ones you haven’t read.">
      {error ? (
        <p className="home-empty">{errorMessage(error, "Couldn't load your mentions")}</p>
      ) : !unread ? (
        <p className="home-empty">…</p>
      ) : !unread.length ? (
        <p className="home-empty">No unread mentions.</p>
      ) : (
        <>
          <ul className="home-list">
            {(every ? unread : unread.slice(0, SHOWN)).map((n) => {
              const { who, body, where } = parts(n);
              return (
                <li key={n.id}>
                  <Link href={hrefOf(n)!} prefetch={false} onClick={() => read.mutate([n.id])}>
                    <span className="home-what">
                      <span className="home-who">
                        <WhoFrom {...who} />
                      </span>
                      <span className="home-said">{body}</span>
                      <small>{where}</small>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
          <More n={unread.length} shown={SHOWN} every={every} onToggle={() => setEvery((v) => !v)} />
        </>
      )}
    </Block>
  );
}

type Place = { kind: "client" | "project"; id: string; name: string; detail: string; logo: string | null; colour: string | null; client: string; starred: boolean; open: number };

// Favourites, your clients and your projects, one at a time. An Owner or
// Admin sees every project, so theirs are the ones they're on a post of.
function Places({ yours, scope, unrestricted }: { yours: HomePost[]; scope: "mine" | "all"; unrestricted: boolean }) {
  const { data: clients } = useClients();
  const { data: projects } = useHomeProjects();
  const { data: starredProjects } = useStarredProjects();
  const { data: starredClients } = useStarredClients();
  const ready = !!clients && !!projects && !!starredProjects && !!starredClients;
  const [tab, setTab] = useState<"stars" | "clients" | "projects" | null>(null);
  const [every, setEvery] = useState(false);
  const { data: logos } = useAvatarUrls((clients ?? []).map((c) => c.logo_asset_id));

  const { stars, clientList, projectList } = useMemo(() => {
    if (!ready) return { stars: [], clientList: [], projectList: [] };
    const openOn = new Map<string, number>();
    for (const p of yours) {
      if (finished(p)) continue;
      for (const id of [p.project.id, p.project.client.id]) openOn.set(id, (openOn.get(id) ?? 0) + 1);
    }
    const on = new Set(yours.flatMap((p) => [p.project.id, p.project.client.id]));
    const narrow = scope === "mine" && unrestricted;
    const clientPlace = (c: NonNullable<typeof clients>[number]): Place => ({
      kind: "client", id: c.id, name: c.name, detail: c.industry || "Client", logo: c.logo_asset_id, colour: c.accent_colour, client: c.name,
      starred: starredClients.some((s) => s.id === c.id), open: openOn.get(c.id) ?? 0,
    });
    const projectPlace = (p: NonNullable<typeof projects>[number]): Place => ({
      kind: "project", id: p.id, name: p.name, detail: p.client.name, logo: p.client.logo_asset_id, colour: p.client.accent_colour, client: p.client.name,
      starred: starredProjects.some((s) => s.id === p.id), open: openOn.get(p.id) ?? 0,
    });
    const live = clients.filter((c) => !c.archived_at && !c.is_sample);
    const byId = new Map(clients.filter((c) => !c.archived_at).map((c) => [c.id, c]));
    const projectById = new Map(projects.map((p) => [p.id, p]));
    return {
      stars: [
        ...starredClients.flatMap((s) => byId.get(s.id) ?? []).map(clientPlace),
        ...starredProjects.flatMap((s) => projectById.get(s.id) ?? []).map(projectPlace),
      ],
      clientList: live.filter((c) => !narrow || on.has(c.id)).map(clientPlace),
      projectList: projects.filter((p) => !narrow || on.has(p.id)).map(projectPlace),
    };
  }, [ready, clients, projects, starredClients, starredProjects, yours, scope, unrestricted]);

  const now = tab ?? (stars.length ? "stars" : "projects");
  const list = now === "stars" ? stars : now === "clients" ? clientList : projectList;
  return (
    <Block
      title="Clients & Projects"
      side={
        <div className="tray" role="group" aria-label="Which to show">
          {(
            [
              ["stars", "Favourites"],
              ["clients", "Clients"],
              ["projects", "Projects"],
            ] as const
          ).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={now === k} onClick={() => (setTab(k), setEvery(false))}>
              {label}
            </button>
          ))}
        </div>
      }
    >
      {!ready ? (
        <p className="home-empty">…</p>
      ) : !list.length ? (
        <p className="home-empty">
          {now === "stars"
            ? "Point at a client or project here and click its star to keep it in Favourites."
            : `None of these have a post you’re on. Everyone’s shows them all.`}
        </p>
      ) : (
        <>
          <ul className="home-list home-places">
            {(every ? list : list.slice(0, SHOWN)).map((p) => (
              <li key={p.id}>
                <Link href={p.kind === "client" ? `/clients/${p.id}` : `/projects/${p.id}`} prefetch={false}>
                  <span className="logo" style={{ background: p.colour || "#6B7280" }} aria-hidden="true">
                    {p.logo ? (
                      logos?.[p.logo] ? (
                        // eslint-disable-next-line @next/next/no-img-element -- short-lived signed storage URL
                        <img src={logos[p.logo]} alt="" loading="lazy" decoding="async" />
                      ) : null
                    ) : (
                      initials(p.client, "?")
                    )}
                  </span>
                  <span className="home-what">
                    <b>{p.name}</b>
                    <small>{p.detail}</small>
                  </span>
                  {p.open > 0 && <span className="home-side">{p.open} open</span>}
                </Link>
                {p.kind === "client" ? (
                  <ClientStarButton clientId={p.id} name={p.name} starred={p.starred} />
                ) : (
                  <StarButton projectId={p.id} name={p.name} starred={p.starred} />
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
