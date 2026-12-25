"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useClientReport, useEditSavedReport, useGenerateReport, useSavedReport, useSavedReports } from "@/hooks/use-client-report";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useInstagramConnections } from "@/hooks/use-instagram";
import { ComputerLink } from "@/components/ui/ComputerLink";
import { Modal } from "@/components/ui/Modal";
import { AiErrorText } from "@/components/ai/AiErrorText";
import { DraftedPoints } from "./DraftedPoints";
import { FollowersChart } from "./FollowersChart";
import { PostByPost } from "./PostByPost";
import {
  buildReport,
  deliveredAt,
  growthIn,
  monthOptions,
  NEXT_DAYS,
  outPosts,
  periodOf,
  requestsFor,
  ROLLING,
  showsInstagram,
  type DailyCount,
  type Item,
  type Period,
  type RPost,
  type RProject,
} from "@/lib/client-report";
import { STAGE } from "@/lib/stage-labels";
import { formatById } from "@/lib/formats";
import { errorMessage } from "@/lib/errors";

// A client's Report (decided directly, 25 Dec 2026): what to say on a call,
// on one page. The same sections for every type of work, with Instagram's
// growth where there's Social Media work. It starts on the project it was
// opened from; the client's other projects, or all of them, are in Project.
// Its figures are always there; Frank writes only on Generate Report
// (decided directly), and each one generated is kept (phase241).
const SHOWN = 8;
const num = (n: number) => n.toLocaleString("en-GB");
const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");
const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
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

export function ClientReport({ projectId, clientId, clientName }: { projectId: string; clientId: string; clientName: string }) {
  const keptId = useSearchParams().get("saved");
  const [scope, setScope] = useState(projectId); // "" for all of them
  const [periodId, setPeriodId] = useState("30");
  return (
    <div className="pad report">
      <h1 className="h1">{clientName} Report</h1>
      <p className="sub">What we delivered, what&rsquo;s waiting on them and what&rsquo;s next. Only your team can open this page.</p>
      {keptId ? (
        <KeptReport key={keptId} id={keptId} projectId={projectId} clientId={clientId} />
      ) : (
        <TodaysReport projectId={projectId} clientId={clientId} scope={scope} setScope={setScope} periodId={periodId} setPeriodId={setPeriodId} />
      )}
    </div>
  );
}

function TodaysReport({
  projectId,
  clientId,
  scope,
  setScope,
  periodId,
  setPeriodId,
}: {
  projectId: string;
  clientId: string;
  scope: string;
  setScope: (id: string) => void;
  periodId: string;
  setPeriodId: (id: string) => void;
}) {
  const router = useRouter();
  const { data, error, dataUpdatedAt } = useClientReport(clientId);
  const { data: prefs } = useClientPreferences(clientId);
  const { data: connections } = useInstagramConnections();
  const { data: kept, error: keptError } = useSavedReports(clientId);
  const generate = useGenerateReport(clientId);
  const [listing, setListing] = useState(false);

  const drawn = useMemo((): Drawn | null => {
    if (!data) return null;
    // "Now" is when it was read, so the page stays the same between renders.
    const now = new Date(dataUpdatedAt);
    return { ...data, now, period: periodOf(periodId, now), contract: prefs?.contracted_posts_per_month ?? null };
  }, [data, dataUpdatedAt, periodId, prefs]);
  const requests = useMemo(
    () => (drawn ? requestsFor(buildReport(scope ? drawn.projects.filter((p) => p.id === scope) : drawn.projects, drawn.posts, drawn.period, drawn.now)) : null),
    [drawn, scope],
  );
  const months = useMemo(() => {
    if (!data) return [];
    const now = new Date(dataUpdatedAt);
    const delivery = new Map(data.projects.map((p) => [p.id, p.delivery]));
    const first = data.posts
      .map((p) => deliveredAt(p, delivery.get(p.projectId) ?? "scheduled", now)?.toISOString())
      .filter((d): d is string => !!d)
      .sort()[0];
    return monthOptions(first ?? null, now);
  }, [data, dataUpdatedAt]);
  const last = kept?.find((k) => k.scope === (scope || "all") && k.period === periodId);
  const address = (id: string) => `/projects/${projectId}/report?saved=${id}`;

  return (
    <>
      <div className="an-filters rp-filters">
        <label className="an-pick">
          <span>Period</span>
          <select aria-label="Period" value={periodId} disabled={generate.isPending} onChange={(e) => setPeriodId(e.target.value)}>
            {ROLLING.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
            <optgroup label="Months">
              {months.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <label className="an-pick">
          <span>Project</span>
          <select aria-label="Project" value={scope} disabled={generate.isPending} onChange={(e) => setScope(e.target.value)}>
            <option value="">All projects</option>
            {data?.projects
              .filter((p) => !p.archived || p.id === projectId)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
        </label>
        <div className="rp-gen">
          <button
            type="button"
            className="btn primary"
            disabled={!drawn || !requests || generate.isPending}
            onClick={() => drawn && generate.mutate({ projectId: scope || null, periodId, period: drawn.period }, { onSuccess: (id) => router.push(address(id)) })}
          >
            {generate.isPending ? "Frank is writing…" : "Generate Report"}
          </button>
          {!!kept?.length && (
            <button type="button" className="btn" onClick={() => setListing(true)}>
              Saved Reports ({kept.length})
            </button>
          )}
        </div>
      </div>
      {generate.error && (
        <p className="autherr">
          <AiErrorText text={errorMessage(generate.error, "Frank couldn't write the report")} />
        </p>
      )}
      {keptError && <p className="autherr">{errorMessage(keptError, "Couldn't load your saved reports")}</p>}
      {requests !== null && (
        <p className="rp-genhint">
          {requests === 0
            ? "Nothing was delivered or is waiting in this period, so there's nothing for Frank to write about."
            : `Generate Report has Frank list the insights to raise${requests === 2 ? " and what to do next" : ""}, and keeps them with these figures. It uses ${requests === 2 ? "2 AI requests" : "1 AI request"}; this page uses none.`}
          {last && (
            <>
              {" "}
              Last generated for this on {fullDay(last.createdAt)}. <Link href={address(last.id)}>Open it</Link>
            </>
          )}
        </p>
      )}

      {error && <p className="autherr">{errorMessage(error, "Couldn't load the Report")}</p>}
      {!data && !error && <p className="sub">Frank is working…</p>}
      {drawn && <Drawing drawn={drawn} clientId={clientId} scope={scope} account={connections && (connections.find((c) => c.client_id === clientId) ?? null)} />}
      {listing && kept && (
        <Modal title="Saved Reports" onClose={() => setListing(false)}>
          <p className="sub">Every report generated for this client, as it was that day. Opening one uses no AI requests.</p>
          <ul className="an-list rp-list rp-saved">
            {kept.map((k) => (
              <li key={k.id}>
                <span className="rp-name">
                  <Link href={address(k.id)}>{k.periodLabel}</Link>
                  <small>{k.projectName}</small>
                </span>
                <span className="rp-side">
                  {fullDay(k.createdAt)}
                  {k.createdBy && <small>{k.createdBy}</small>}
                </span>
              </li>
            ))}
          </ul>
        </Modal>
      )}
    </>
  );
}

// A generated Report as it was (phase241): the same page, drawn from what
// was kept, with Frank's words. Only the words can be changed.
function KeptReport({ id, projectId, clientId }: { id: string; projectId: string; clientId: string }) {
  const { data: kept, error } = useSavedReport(clientId, id);
  const edit = useEditSavedReport(id);
  const drawn = useMemo((): Drawn | null => {
    if (!kept) return null;
    const s = kept.snapshot;
    const now = new Date(s.now);
    return { ...s, now, period: { ...periodOf(kept.period, now), since: new Date(s.since), until: new Date(s.until), prevSince: new Date(s.prevSince) } };
  }, [kept]);
  const back = (
    <Link className="btn" href={`/projects/${projectId}/report`}>
      Back to Today&rsquo;s Report
    </Link>
  );
  if (error || kept === null) {
    return (
      <>
        <p className="autherr">{error ? errorMessage(error, "Couldn't load this report") : "This report can't be found."}</p>
        {back}
      </>
    );
  }
  if (!kept || !drawn) return <p className="sub">Frank is working…</p>;
  const scope = kept.scope === "all" ? "" : kept.scope;
  const words = (kind: "insights" | "recommendations", label: string, empty: string) => (
    <DraftedPoints label={label} text={kept[kind]} empty={empty} save={(t) => edit.mutateAsync(kind === "insights" ? { insights: t } : { recommendations: t })} max={6000} />
  );
  return (
    <>
      <div className="rp-kept">
        <div>
          <b>{kept.periodLabel}</b>
          <span>
            {kept.projectName}. Generated on {fullDay(kept.createdAt)}
            {kept.createdBy ? ` by ${kept.createdBy}` : ""}, with the figures as they were.
          </span>
        </div>
        {back}
      </div>
      <Drawing
        drawn={drawn}
        clientId={clientId}
        scope={scope}
        kept={{
          username: kept.snapshot.username,
          captions: kept.snapshot.captions,
          insights: words("insights", "Insights", "Frank has no insights here. Write your own, or generate the report again."),
          recommendations: words("recommendations", "Recommendations", "Frank recommends once two of the period's posts have figures. Write your own, or generate the report again."),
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
}: {
  drawn: Drawn;
  clientId: string;
  scope: string;
  // The client's Instagram now; null with none, undefined while loading.
  account?: { username: string; needs_reconnect_at: string | null } | null;
  kept?: { username: string | null; captions: Record<string, string>; insights: ReactNode; recommendations: ReactNode };
}) {
  const { now, period, contract } = drawn;
  const view = useMemo(() => {
    const projects = scope ? drawn.projects.filter((p) => p.id === scope) : drawn.projects;
    return {
      now,
      period,
      report: buildReport(projects, drawn.posts, period, now),
      instagram: showsInstagram(projects),
      growth: growthIn(drawn.followers, period),
      savedFrom: drawn.followers[0]?.on ?? null,
      out: outPosts(drawn.projects, drawn.posts, now),
    };
  }, [drawn, scope, period, now]);
  const r = view.report;
  // A contract covers all of the client's posts, by the month.
  const vsContract = period.month && !scope && contract !== null;
  const allWork = !scope;
  const livePosts = r.delivered.filter((d) => d.project.delivery === "scheduled");
  const overdue = r.waiting.filter((w) => w.at && w.at < now).length;
  const username = kept ? kept.username : account?.username;
  // Drawn afresh for another project or stretch of time.
  const which = `${scope}|${period.month ? "m" : ""}${Math.round((period.until.getTime() - period.since.getTime()) / 86_400_000)}|${period.month ? period.since.getTime() : ""}`;

  return (
    <>
      <div className={`stats rp-stats${view.instagram ? " four" : ""}`}>
        <Tile
          n={num(r.delivered.length)}
          l="Delivered"
          hint={vsContract ? `${num(r.deliveredPosts)} of ${num(contract)} posts in the contract` : `${num(r.deliveredBefore)} ${view.period.prevLabel}`}
        />
        <Tile n={num(r.waiting.length)} l="Waiting on the client" hint={overdue ? `${num(overdue)} past the planned date` : "Right now"} />
        <Tile n={num(r.next.length)} l="Coming up" hint={`In the next ${NEXT_DAYS} days`} />
        {view.instagram && (
          <Tile
            n={view.growth ? signed(view.growth.change) : "—"}
            l="Instagram followers"
            hint={view.growth ? `${num(view.growth.to.followers)} on ${readingDay(view.growth.to.on)}` : "Not enough days yet"}
          />
        )}
      </div>

      {kept && (
        <Section title="Insights" sub="What stood out, to use on a call">
          {kept.insights}
        </Section>
      )}

      {view.instagram && (
        <Section title="Instagram Growth" sub={username ? `@${username}` : undefined}>
          {!kept && account === null ? (
            <p className="note">
              Connect their account in{" "}
              <ComputerLink className="inlink" href={`/clients/${clientId}/settings/instagram`}>
                Client Settings → Instagram
              </ComputerLink>{" "}
              and Frank will save its followers every day.
            </p>
          ) : (
            <>
              {account?.needs_reconnect_at && (
                <p className="note">
                  This account needs reconnecting in{" "}
                  <ComputerLink className="inlink" href={`/clients/${clientId}/settings/instagram`}>
                    Client Settings → Instagram
                  </ComputerLink>
                  . No new days are saved until then.
                </p>
              )}
              {view.growth ? (
                <>
                  <p className="rp-line-t">
                    {num(view.growth.from.followers)} followers on {readingDay(view.growth.from.on)}, {num(view.growth.to.followers)} on{" "}
                    {readingDay(view.growth.to.on)}.
                  </p>
                  <FollowersChart key={which} readings={view.growth.readings} />
                </>
              ) : (
                (kept || account) && (
                  <p className="rp-none">
                    {kept
                      ? "There weren't two days of followers to compare in this period."
                      : view.savedFrom
                      ? `Followers are saved once a day, from ${readingDay(view.savedFrom)}. Growth shows once this period has two days to compare.`
                      : "Followers are saved once a day. Growth shows once there are two days to compare."}
                  </p>
                )
              )}
            </>
          )}
        </Section>
      )}

      <Section title="What We Delivered">
        {r.delivered.length === 0 ? (
          <p className="rp-none">Nothing delivered in this period.</p>
        ) : (
          <div className="rp-cols">
            <List
              items={r.delivered}
              project={allWork}
              side={(i) => (
                <>
                  {i.post.permalink && (
                    <a href={i.post.permalink} target="_blank" rel="noreferrer">
                      See on Instagram
                    </a>
                  )}
                  <span>{dayMonth(i.at!)}</span>
                </>
              )}
            />
            <div>
              <h3 className="an-h rp-by">By format</h3>
              <div className="an-bars">
                {r.byFormat.map((f) => (
                  <div className="an-bar" key={f.format ?? ""}>
                    <span className="rp-bar-l" title={formatLabel(f.format)}>
                      {formatLabel(f.format)}
                    </span>
                    <span className="an-bar-t">
                      <i style={{ width: `${(f.count / r.byFormat[0].count) * 100}%` }} />
                    </span>
                    <span className="an-bar-n">{f.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Section>

      {livePosts.length > 0 && (
        <>
          <Section title="Post by Post" sub="How each post did, against their own average">
            <PostByPost key={which} items={livePosts} all={view.out} clientId={clientId} showProject={allWork} kept={kept} />
          </Section>
          {kept && (
            <Section title="What We Recommend" sub="From this period&rsquo;s posts">
              {kept.recommendations}
            </Section>
          )}
        </>
      )}

      <Section title="Waiting on the Client" sub="With them for review now, whatever the period">
        {r.waiting.length === 0 ? (
          <p className="rp-none">Nothing is waiting on them.</p>
        ) : (
          <List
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

      <Section title="What’s Next" sub={`Planned for the next ${NEXT_DAYS} days`}>
        {r.next.length === 0 ? (
          <p className="rp-none">Nothing is planned for the next {NEXT_DAYS} days.</p>
        ) : (
          <List items={r.next} project={allWork} side={(i) => <><span className="rp-state">{standing(i)}</span><span>{dayMonth(i.at!)}</span></>} />
        )}
      </Section>
    </>
  );
}

// Where a post stands, in words for the client rather than the team's own
// stages.
function standing(i: Item) {
  if (i.post.stage >= STAGE.approved) return "Approved";
  if (i.post.stage === STAGE.review && !i.post.exception) return "With the client";
  return "In progress";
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

// The first few, and the rest on asking.
function List({ items, project, side }: { items: Item[]; project: boolean; side: (i: Item) => ReactNode }) {
  const [every, setEvery] = useState(false);
  const shown = every ? items : items.slice(0, SHOWN);
  return (
    <div>
      <ul className="an-list rp-list">
        {shown.map((i) => (
          <li key={i.post.id}>
            <span className="rp-name">
              <Link href={`/creatives/${i.post.id}`}>{i.post.name}</Link>
              <small>{[formatLabel(i.post.format), project ? i.project.name : null].filter(Boolean).join(" · ")}</small>
            </span>
            <span className="rp-side">{side(i)}</span>
          </li>
        ))}
      </ul>
      {items.length > SHOWN && (
        <button type="button" className="btn sm rp-more" onClick={() => setEvery((v) => !v)}>
          {every ? "Show Fewer" : `Show All ${items.length}`}
        </button>
      )}
    </div>
  );
}
