"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useClientReport, useEditSavedReport, useGenerateReport, useSavedReport, useSavedReports, type SavedReportRow } from "@/hooks/use-client-report";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useClientInstagramFeed, useInstagramConnections } from "@/hooks/use-instagram";
import { usePhoneScreen } from "@/hooks/use-phone-screen";
import { usePostHover } from "@/hooks/use-post-hover";
import { usePreviewPosts } from "@/hooks/use-preview-posts";
import { useMonthlyStrategies } from "@/hooks/use-monthly-strategy";
import { ComputerLink } from "@/components/ui/ComputerLink";
import { AiErrorText } from "@/components/ai/AiErrorText";
import type { NotifiedPost } from "@/components/app-shell/NotificationPreview";
import { GrowthChart } from "./GrowthChart";
import { PostByPost, type KeptPosts } from "./PostByPost";
import { WrittenPoints } from "./WrittenPoints";
import { ReportCover, useDownload } from "./ReportDownload";
import { MonthByMonth, WhatWorked } from "./ReportTables";
import {
  bestPosts,
  buildReport,
  byType,
  growthIn,
  lastMonth,
  monthLabel,
  NEXT_DAYS,
  NOTHING_WRITTEN,
  outPosts,
  periodOf,
  reportOf,
  showsInstagram,
  thisMonth,
  toWrite,
  trendOf,
  type DailyCount,
  type Item,
  type Period,
  type RPost,
  type RProject,
  type Story,
} from "@/lib/client-report";
import { FIGURES, figuresOf, totalsOf, type FigureKey } from "@/lib/post-results";
import { isSignedOff, STAGE } from "@/lib/stage-labels";
import { formatById } from "@/lib/formats";
import { addMonths, planOf, type PlanField } from "@/lib/monthly-strategy";
import { errorMessage } from "@/lib/errors";

// A client's Report (decided directly, 25 Dec 2026): what to say on a call,
// on one page. The same sections for every type of work, with Instagram's
// growth where there's Social Media work. It starts on the project it was
// opened from; the client's other projects, or all of them, are in Project.
// This month's figures are always there; Frank writes only on Generate
// Report (decided directly), once a month is over, and each is kept.
const SHOWN = 8;
const num = (n: number) => n.toLocaleString("en-GB");
const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
// "December": a month is always named, never "this month" (direct instruction).
const monthName = (d: Date) => d.toLocaleDateString("en-GB", { month: "long" });
const fullDay = (at: string) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const readingDay = (on: string) => dayMonth(new Date(`${on}T12:00:00`));
const formatLabel = (f: string | null) => (f ? (formatById(f)?.label ?? f) : "Other");

// Everything one Report is drawn from: today's, or a kept one's as it was.
interface Drawn {
  now: Date;
  period: Period;
  projects: RProject[];
  posts: RPost[];
  followers: DailyCount[];
  contract: number | null;
}

// This month as it stands, or a month already generated (?saved=). There
// are no dates to pick (decided directly): a report is made once its month
// is over, and every one made is in Month.
export function ClientReport({ projectId, clientId, clientName }: { projectId: string; clientId: string; clientName: string }) {
  const router = useRouter();
  const search = useSearchParams();
  const keptId = search.get("saved");
  const [today] = useState(() => new Date());
  const { data, error } = useClientReport(clientId);
  const { data: rows, error: rowsError } = useSavedReports(clientId);
  const generate = useGenerateReport(clientId);
  const open = rows?.find((k) => k.id === keptId);
  // "all", or a project.
  const scope = open?.scope ?? search.get("project") ?? projectId;
  const mine = (rows ?? []).filter((k) => k.scope === scope);

  // The client's projects, and any gone since that a report was made for.
  const projects = useMemo(() => {
    const out = new Map((data?.projects ?? []).filter((p) => !p.archived || p.id === projectId).map((p) => [p.id, p.name]));
    for (const k of rows ?? []) if (k.scope !== "all" && !out.has(k.scope)) out.set(k.scope, k.projectName);
    return [...out];
  }, [data, rows, projectId]);

  const show = (to: { scope: string; saved?: string }) => {
    const q = to.saved ? `?saved=${to.saved}` : to.scope === projectId ? "" : `?project=${to.scope}`;
    generate.reset();
    router.push(`/projects/${projectId}/report${q}`);
  };

  return (
    <div className="pad report">
      {/* Back to its project, as Settings' X (direct instruction). */}
      <Link className="help-ib rp-close" href={`/projects/${projectId}`} aria-label="Close Report" title="Close Report">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18 6L6 18M6 6l12 12" />
        </svg>
      </Link>
      <div className="rp-head">
        <div>
          <h1 className="h1">{clientName} Report</h1>
          <p className="sub">What we delivered, what&rsquo;s waiting on them and what&rsquo;s next. Only your team can open this page.</p>
        </div>
        <div className="an-filters rp-filters">
          <label className="an-pick">
            <span>Month</span>
            <select aria-label="Month" value={open?.id ?? ""} disabled={!rows || generate.isPending} onChange={(e) => show({ scope, saved: e.target.value || undefined })}>
              <option value="">{monthName(today)} so far</option>
              {mine.map((k) => (
                <option key={k.id} value={k.id}>
                  {k.periodLabel}
                </option>
              ))}
            </select>
          </label>
          <label className="an-pick">
            <span>Project</span>
            <select
              aria-label="Project"
              value={scope}
              disabled={!data || generate.isPending}
              // The same month of the other's, where it has one.
              onChange={(e) => show({ scope: e.target.value, saved: open && rows?.find((k) => k.scope === e.target.value && k.period === open.period)?.id })}
            >
              <option value="all">All projects</option>
              {projects.map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {error && <p className="autherr">{errorMessage(error, "Couldn't load the Report")}</p>}
      {rowsError && <p className="autherr">{errorMessage(rowsError, "Couldn't load the months already generated")}</p>}
      {keptId ? (
        <KeptReport key={keptId} id={keptId} projectId={projectId} clientId={clientId} clientName={clientName} generate={generate} />
      ) : (
        <ThisMonth key={scope} clientId={clientId} scope={scope} rows={rows && mine} generate={generate} onMade={(saved) => show({ scope, saved })} />
      )}
    </div>
  );
}

type Generate = ReturnType<typeof useGenerateReport>;
const planFor = (rows: ReturnType<typeof useMonthlyStrategies>["data"], month: string) => planOf(rows?.find((r) => r.month === month && !r.archived_at));

function GenerateError({ generate }: { generate: Generate }) {
  if (!generate.error) return null;
  return (
    <p className="autherr">
      <AiErrorText text={errorMessage(generate.error, "Frank couldn't write the report")} />
    </p>
  );
}

const requestsText = (n: number) => `${n} AI request${n === 1 ? "" : "s"}`;

function ThisMonth({ clientId, scope, rows, generate, onMade }: { clientId: string; scope: string; rows?: SavedReportRow[]; generate: Generate; onMade: (id: string) => void }) {
  const { data, error, dataUpdatedAt } = useClientReport(clientId);
  const { data: prefs } = useClientPreferences(clientId);
  const { data: connections } = useInstagramConnections();
  const { data: strategies } = useMonthlyStrategies(clientId);
  const drawn = useMemo((): Drawn | null => {
    if (!data) return null;
    // "Now" is when it was read, so the page stays the same between renders.
    const now = new Date(dataUpdatedAt);
    return { ...data, now, period: periodOf(thisMonth(now), now), contract: prefs?.contracted_posts_per_month ?? null };
  }, [data, dataUpdatedAt, prefs]);
  // The month just over: what a report on it would hold.
  const last = useMemo(() => {
    if (!drawn) return null;
    const id = lastMonth(drawn.now);
    const period = periodOf(id, drawn.now);
    const report = buildReport(scope === "all" ? drawn.projects : drawn.projects.filter((p) => p.id === scope), drawn.posts, period, drawn.now);
    return { id, period, label: monthLabel(id), todo: toWrite(report, NOTHING_WRITTEN) };
  }, [drawn, scope]);

  if (!drawn || !last) return error ? null : <p className="sub">Frank is working…</p>;
  const made = rows?.find((k) => k.period === last.id);
  const { requests, posts, recommendations } = last.todo;
  const written = ["the insights to raise", recommendations && "what to do next", posts.length && `an analysis of ${posts.length === 1 ? "its one post" : `each of its ${posts.length} posts`}`].filter(Boolean) as string[];
  const monthKey = `${thisMonth(drawn.now).slice(2)}-01`;
  const nextOn = new Date(drawn.period.until).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
  return (
    <>
      <GenerateError generate={generate} />
      {rows && (
        <div className="rp-kept">
          {made ? (
            <div>
              <b>{last.label} is ready</b>
              <span>{monthName(drawn.period.since)}&rsquo;s report can be generated from {nextOn}.</span>
            </div>
          ) : requests ? (
            <div>
              <b>{last.label} report</b>
              <span>
                {generate.isPending
                  ? "Frank is reading the month and writing. This can take a minute or two."
                  : `Frank writes ${written.length > 1 ? `${written.slice(0, -1).join(", ")} and ${written.at(-1)}` : written[0]}. It uses ${requestsText(requests)}, once: the report is then kept in Month.`}
              </span>
            </div>
          ) : (
            <div>
              <b>No {last.label} report</b>
              <span>
                Nothing was delivered in {last.label}. {monthName(drawn.period.since)}&rsquo;s report can be generated from {nextOn}.
              </span>
            </div>
          )}
          {made ? (
            <button type="button" className="btn" onClick={() => onMade(made.id)}>
              Open Report
            </button>
          ) : (
            requests > 0 && (
              <button
                type="button"
                className="btn primary"
                disabled={generate.isPending}
                onClick={() => generate.mutate({ projectId: scope === "all" ? null : scope, month: last.id, period: last.period }, { onSuccess: onMade })}
              >
                {generate.isPending ? "Frank is writing…" : "Generate Report"}
              </button>
            )
          )}
        </div>
      )}
      <Drawing drawn={drawn} clientId={clientId} scope={scope} account={connections && (connections.find((c) => c.client_id === clientId) ?? null)} plan={planFor(strategies, monthKey)} next={planFor(strategies, addMonths(monthKey, 1))} />
    </>
  );
}

// A generated Report as it was (phase241): the same page, drawn from what
// was kept, with Frank's words. Only the words can be changed.
function KeptReport({ id, projectId, clientId, clientName, generate }: { id: string; projectId: string; clientId: string; clientName: string; generate: Generate }) {
  const { data: kept, error } = useSavedReport(clientId, id);
  const edit = useEditSavedReport(id);
  const { printing, download } = useDownload(kept ? `${clientName} ${kept.periodLabel} Report` : "Report");
  const drawn = useMemo((): Drawn | null => {
    if (!kept) return null;
    const s = kept.snapshot;
    const now = new Date(s.now);
    return { ...s, now, period: { ...periodOf(kept.period, now), since: new Date(s.since), until: new Date(s.until), prevSince: new Date(s.prevSince) } };
  }, [kept]);
  if (error || kept === null) {
    return (
      <>
        <p className="autherr">{error ? errorMessage(error, "Couldn't load this report") : "This report can't be found."}</p>
        <Link className="btn" href={`/projects/${projectId}/report`}>
          Back to This Month
        </Link>
      </>
    );
  }
  if (!kept || !drawn) return <p className="sub">Frank is working…</p>;
  const monthly = drawn.period.month;
  // One part of its story; nothing where Frank wrote nothing.
  const words = (part: "summary" | "delivered" | "worked", label: string, prose = false) =>
    kept.story[part]?.trim() ? (
      <WrittenPoints label={label} text={kept.story[part]!} empty="" prose={prose} save={(text) => edit.mutateAsync({ story: { ...kept.story, [part]: text } satisfies Story })} max={4000} />
    ) : null;
  // What Frank couldn't write the first time, or didn't yet write then.
  const missing = monthly ? toWrite(reportOf(kept.snapshot, kept.scope).report, kept).requests : 0;
  return (
    <>
      <GenerateError generate={generate} />
      <div className="rp-kept">
        <div>
          <b>{kept.periodLabel}</b>
          <span>
            {kept.projectName}. Generated on {fullDay(kept.createdAt)}
            {kept.createdBy ? ` by ${kept.createdBy}` : ""}, with the figures as they were.
            {missing > 0 && ` Frank has more to write on it. Finishing it uses ${requestsText(missing)}.`}
          </span>
        </div>
        <div className="rp-kept-acts">
          {missing > 0 && (
            <button type="button" className="btn primary" disabled={generate.isPending} onClick={() => generate.mutate({ reportId: id })}>
              {generate.isPending ? "Frank is writing…" : "Finish Report"}
            </button>
          )}
          <button type="button" className={missing > 0 ? "btn" : "btn primary"} disabled={printing || generate.isPending} onClick={download}>
            {printing ? "Getting it ready…" : "Download PDF"}
          </button>
        </div>
      </div>
      <ReportCover clientId={clientId} clientName={clientName} month={kept.periodLabel} project={kept.scope === "all" ? null : kept.projectName} />
      <Drawing
        drawn={drawn}
        clientId={clientId}
        scope={kept.scope}
        printing={printing}
        plan={kept.story.plan ?? []}
        next={kept.story.next ?? []}
        kept={{
          username: kept.snapshot.username,
          summary: words("summary", "Summary", true),
          delivered: words("delivered", "How the posts delivered on the strategy"),
          worked: words("worked", "Why they worked"),
          insights: <WrittenPoints label="Insights" text={kept.insights} empty="Frank has no insights here." save={(insights) => edit.mutateAsync({ insights })} max={6000} />,
          recommends: !!kept.recommendations.trim(),
          recommendations: (
            <WrittenPoints
              label="Recommendations"
              text={kept.recommendations}
              empty="Frank recommends once two of the month's posts have figures from Instagram."
              save={(recommendations) => edit.mutateAsync({ recommendations })}
              max={6000}
            />
          ),
          posts: {
            captions: kept.snapshot.captions,
            analyses: kept.analyses,
            saveAnalysis: (postId, text) => edit.mutateAsync({ analyses: { ...kept.analyses, [postId]: text } }),
            monthly,
          },
        }}
      />
    </>
  );
}

function Drawing({
  drawn,
  clientId,
  scope,
  account,
  kept,
  plan,
  next,
  printing = false,
}: {
  drawn: Drawn;
  clientId: string;
  // "all", or a project.
  scope: string;
  // The client's Instagram now; null with none, undefined while loading.
  account?: { username: string; needs_reconnect_at: string | null } | null;
  // `recommends`: Frank had something to recommend.
  kept?: { username: string | null; insights: ReactNode; recommendations: ReactNode; recommends: boolean; posts: KeptPosts; summary: ReactNode; delivered: ReactNode; worked: ReactNode };
  // The month's strategy, and the next month's.
  plan: PlanField[];
  next: PlanField[];
  printing?: boolean;
}) {
  const { now, period, contract } = drawn;
  const view = useMemo(() => {
    const projects = scope === "all" ? drawn.projects : drawn.projects.filter((p) => p.id === scope);
    return {
      now,
      period,
      report: buildReport(projects, drawn.posts, period, now),
      instagram: showsInstagram(projects),
      growth: growthIn(drawn.followers, period),
      savedFrom: drawn.followers[0]?.on ?? null,
      trend: trendOf(projects, drawn.posts, period, now),
      out: outPosts(drawn.projects, drawn.posts, now),
    };
  }, [drawn, scope, period, now]);
  const r = view.report;
  // A contract covers all of the client's posts, by the month.
  const allWork = scope === "all";
  const vsContract = period.month && allWork && contract !== null;
  const livePosts = r.delivered.filter((d) => d.project.delivery === "scheduled");
  const otherWork = r.delivered.filter((d) => d.project.delivery !== "scheduled");
  const otherList = <List printing={printing} items={otherWork} project={allWork} side={(i) => <span>{dayMonth(i.at!)}</span>} />;
  // Only worth saying where there's more than one.
  const formats = r.byFormat.length > 1 ? r.byFormat.map((f) => `${formatLabel(f.format)} ${f.count}`).join(" · ") : "";
  const overdue = r.waiting.filter((w) => w.at && w.at < now).length;
  const username = kept ? kept.username : account?.username;
  // None for a report kept from when any dates could be picked.
  const name = period.month ? monthName(period.since) : null;

  const types = byType(livePosts.map((d) => d.post));
  const best = bestPosts(livePosts);
  const pictures = useInstagramPictures(clientId, livePosts);
  const connected = !kept && !!account && !account.needs_reconnect_at;
  const match = useMemo(
    () => (connected ? { clientId, taken: new Map(drawn.posts.flatMap((p) => (p.permalink ? [[p.permalink, p.name] as const] : []))) } : undefined),
    [connected, clientId, drawn.posts],
  );
  const aim = next.filter((f) => f.label === "Objective" || f.label === "Themes and campaigns");
  return (
    <>
      {kept?.summary && <Section title="Executive Summary">{kept.summary}</Section>}
      <div className="stats rp-stats">
        <Tile
          n={num(r.delivered.length)}
          l="Delivered"
          hint={vsContract ? `${num(r.deliveredPosts)} of ${num(contract)} posts in the contract` : `${num(r.deliveredBefore)} ${view.period.prevLabel}`}
        />
        <Tile n={num(r.waiting.length)} l="Waiting for approval" hint={overdue ? `${num(overdue)} past the planned date` : kept ? "When it was generated" : "Right now"} />
        <Tile n={num(r.next.length)} l="Coming up" hint={kept ? `In the ${NEXT_DAYS} days after` : `In the next ${NEXT_DAYS} days`} />
      </div>
      <Results posts={livePosts.map((d) => d.post)} before={r.postsBefore} beforeLabel={view.period.prevLabel} />

      {/* One column, every section the same width, in the order a call goes
          (direct instruction). */}
      {kept && (
        <Section title="Insights" sub={name ? `What stood out in ${name}` : "What stood out"}>
          {kept.insights}
        </Section>
      )}
      {plan.length > 0 && livePosts.length > 0 && (
        <Section title="Our Strategy" sub={name ? `What ${name}’s posts set out to do` : undefined}>
          <Plan fields={plan} />
          {kept?.delivered && (
            <>
              <h3 className="rp-also">How the Posts Delivered on It</h3>
              {kept.delivered}
            </>
          )}
        </Section>
      )}
      <MonthByMonth rows={view.trend} />
      {view.instagram && (
        <Section title="Instagram Growth" sub={username ? `@${username}` : undefined}>
          {!kept && account === null ? (
            <p className="note">
              <span>
                Connect their account in{" "}
                <ComputerLink className="inlink" href={`/clients/${clientId}/settings/instagram`}>
                  Client Settings → Instagram
                </ComputerLink>{" "}
                and Frank will save its followers every day.
              </span>
            </p>
          ) : (
            <>
              {account?.needs_reconnect_at && (
                <p className="note">
                  <span>
                    This account needs reconnecting in{" "}
                    <ComputerLink className="inlink" href={`/clients/${clientId}/settings/instagram`}>
                      Client Settings → Instagram
                    </ComputerLink>
                    . No new days are saved until then.
                  </span>
                </p>
              )}
              {(kept || account) && (
                <GrowthChart
                  growth={view.growth}
                  items={livePosts}
                  period={period}
                  now={now}
                  noGrowth={
                    kept
                      ? "There weren't two days of followers to compare that month."
                      : view.savedFrom
                      ? `Followers are saved once a day, from ${readingDay(view.savedFrom)}. Growth shows once ${name ?? "it"} has two days to compare.`
                      : "Followers are saved once a day. Growth shows once there are two days to compare."
                  }
                />
              )}
            </>
          )}
        </Section>
      )}
      <WhatWorked types={types} best={best} all={view.out} why={kept?.worked} />
      {kept && livePosts.length > 0 && (
        <Section title="What We Recommend" sub={`From ${name ?? "these"}${name ? "’s" : ""} posts`}>
          {kept.recommendations}
        </Section>
      )}

      <Section title="What’s Next" sub={kept ? `Planned for the ${NEXT_DAYS} days after this was written` : `Planned for the next ${NEXT_DAYS} days`}>
        {aim.length > 0 && <Plan fields={aim} />}
        {r.next.length === 0 ? (
          <p className="rp-none">{kept ? "Nothing was planned." : `Nothing is planned for the next ${NEXT_DAYS} days.`}</p>
        ) : (
          <List printing={printing} items={r.next} project={allWork} side={(i) => <><span className="rp-state">{standing(i)}</span><span>{dayMonth(i.at!)}</span></>} />
        )}
      </Section>
      <Section title="Waiting for Approval" sub={kept ? "In review the day this was written" : "In review now, whatever the month"}>
        {r.waiting.length === 0 ? (
          <p className="rp-none">Nothing is waiting for approval.</p>
        ) : (
          <List
            printing={printing}
            items={r.waiting}
            project={allWork}
            side={(i) =>
              !i.at ? (
                <span>No date yet</span>
              ) : i.at < view.now ? (
                <span className="an-late">Was planned for {dayMonth(i.at)}</span>
              ) : (
                <span>Planned for {dayMonth(i.at)}</span>
              )
            }
          />
        )}
      </Section>
      {/* Posts with how they did, then the work that has no figures: each
          thing delivered is here once (direct instruction). */}
      {livePosts.length > 0 ? (
        <PostByPost items={livePosts} all={view.out} formats={formats} showProject={allWork} kept={kept?.posts} printing={printing} pictures={pictures} match={match}>
          {otherWork.length > 0 && (
            <>
              <h3 className="rp-also">Other Work</h3>
              {otherList}
            </>
          )}
        </PostByPost>
      ) : (
        <Section title="What We Delivered">
          {otherWork.length > 0 ? (
            otherList
          ) : (
            <p className="rp-none">
              Nothing delivered{name ? ` in ${name}` : ""}
              {kept ? "" : " yet"}.
            </p>
          )}
        </Section>
      )}
    </>
  );
}

// Where a post stands, in words for the client rather than the team's own
// stages.
function standing(i: Item) {
  if (isSignedOff(i.post.stage)) return "Approved";
  if (i.post.stage === STAGE.review && !i.post.exception) return "With the client";
  return "In progress";
}

// A strategy's fields, each under its name.
function Plan({ fields }: { fields: PlanField[] }) {
  return (
    <dl className="rp-plan">
      {fields.map((f) => (
        <div key={f.label}>
          <dt>{f.label}</dt>
          <dd>{f.value}</dd>
        </div>
      ))}
    </dl>
  );
}

// Instagram's own pictures of the posts on it, by their links: Frank clears
// a post's artwork a while after it goes live. As far back as the oldest of
// them, up to a few pages of the feed.
const FEED_PAGES = 5;
function useInstagramPictures(clientId: string, items: Item[]): Map<string, string> {
  const links = items.flatMap((i) => i.post.permalink ?? []);
  const { data, hasNextPage, isFetchingNextPage, isError, fetchNextPage } = useClientInstagramFeed(links.length ? clientId : null);
  const found = useMemo(() => {
    const out = new Map<string, string>();
    for (const p of data?.pages ?? []) if (p.status === "ok") for (const m of p.feed.posts) if (m.permalink && m.imageUrl) out.set(m.permalink, m.imageUrl);
    return out;
  }, [data]);
  const more = !!data && hasNextPage && !isFetchingNextPage && !isError && data.pages.length < FEED_PAGES && links.some((l) => !found.has(l));
  useEffect(() => {
    if (more) void fetchNextPage();
  }, [more, fetchNextPage]);
  return found;
}

// How the month's posts did together (direct instruction): only what
// Instagram has given, so views and the rest join once Frank can read them.
// Followers are the account's, not these posts': they're in Instagram Growth.
function Results({ posts, before, beforeLabel }: { posts: RPost[]; before: RPost[]; beforeLabel: string }) {
  const t = totalsOf(posts.map(figuresOf));
  const b = totalsOf(before.map(figuresOf));
  if (t.interactions === null) return null;
  const from = t.posts < posts.length ? `${t.posts} of ${posts.length} posts` : `${t.posts} post${t.posts === 1 ? "" : "s"}`;
  const parts = FIGURES.filter((f) => ["likes", "comments", "saves", "shares"].includes(f.key) && t.figures[f.key] !== undefined).map((f, i) => (i ? f.label.toLowerCase() : f.label));
  const made = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0];
  const total = (key: FigureKey) => {
    const n = t.figures[key];
    if (n === undefined) return null;
    const was = b.figures[key];
    return <Tile key={key} n={num(n)} l={FIGURES.find((f) => f.key === key)!.label} hint={was === undefined ? `From ${from}` : `${num(was)} ${beforeLabel}`} />;
  };
  const one = (n: number) => (Math.round(n * 10) / 10).toLocaleString("en-GB");
  return (
    <div className="stats rp-stats rp-results">
      {total("views")}
      {total("reach")}
      <Tile n={num(t.interactions)} l="Engagement" hint={`${made} on ${from}`} />
      {t.rate !== null ? (
        <Tile n={`${(t.rate * 100).toFixed(1)}%`} l="Engagement rate" hint="Of accounts reached" />
      ) : (
        <Tile n={one(t.average!)} l="Average per post" hint={b.average === null ? `From ${from}` : `${one(b.average)} ${beforeLabel}`} />
      )}
      {total("likes")}
      {total("comments")}
      {total("saves")}
      {total("shares")}
    </div>
  );
}

function Tile({ n, l, hint }: { n: string; l: string; hint: string }) {
  return (
    <div className="stat">
      <div className="n">{n}</div>
      <div className="l">{l}</div>
      <div className="an-hint">{hint}</div>
    </div>
  );
}

function Section({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="rp-sec">
      <div className="rp-sec-h">
        <h2>{title}</h2>
        {sub && <span>{sub}</span>}
      </div>
      {children}
    </section>
  );
}

// It brings every platform's post with it.
const PostPreview = dynamic(() => import("@/components/app-shell/NotificationPreview").then((m) => m.NotificationPreview), { ssr: false });

// The first few, and the rest on asking. Pointing at one shows the post, as
// the table does (direct instruction, 26 Dec 2026); a phone has no hover.
function List({ items, project, side, printing }: { items: Item[]; project: boolean; printing: boolean; side: (i: Item) => ReactNode }) {
  const [every, setEvery] = useState(false);
  const shown = every || printing ? items : items.slice(0, SHOWN);
  const phone = usePhoneScreen();
  const { data: posts } = usePreviewPosts(phone ? [] : shown.map((i) => i.post.id));
  const { hover, pointed, hold, enter, leave, close } = usePostHover<NotifiedPost>();
  return (
    <div>
      <ul className="an-list rp-list">
        {shown.map((i) => (
          <li
            key={i.post.id}
            onMouseEnter={(e) => {
              const post = posts?.get(i.post.id);
              if (post) enter(post, e.currentTarget.querySelector<HTMLElement>("a")!);
            }}
            onMouseLeave={leave}
            onClick={close}
          >
            <span className="rp-name">
              <Link href={`/creatives/${i.post.id}`}>{i.post.name}</Link>
              <small>{[formatLabel(i.post.format), project ? i.project.name : null].filter(Boolean).join(" · ")}</small>
            </span>
            <span className="rp-side">{side(i)}</span>
          </li>
        ))}
      </ul>
      {!phone && !printing && posts && (
        <PostPreview posts={[...posts.values()]} pointed={pointed} hover={hover} onMouseEnter={hold} onMouseLeave={leave} />
      )}
      {items.length > SHOWN && (
        <button type="button" className="btn sm rp-more" onClick={() => setEvery((v) => !v)}>
          {every ? "Show Fewer" : `Show All ${items.length}`}
        </button>
      )}
    </div>
  );
}
