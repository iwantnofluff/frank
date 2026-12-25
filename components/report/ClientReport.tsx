"use client";

import { useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useClientReport } from "@/hooks/use-client-report";
import { useClientPreferences } from "@/hooks/use-client-preferences";
import { useInstagramConnections } from "@/hooks/use-instagram";
import { ComputerLink } from "@/components/ui/ComputerLink";
import { FollowersChart } from "./FollowersChart";
import { ReportNotes } from "./ReportNotes";
import {
  buildReport,
  deliveredAt,
  growthIn,
  monthOptions,
  NEXT_DAYS,
  periodOf,
  ROLLING,
  showsInstagram,
  type Item,
} from "@/lib/client-report";
import { STAGE } from "@/lib/stage-labels";
import { formatById } from "@/lib/formats";
import { errorMessage } from "@/lib/errors";

// A client's Report (decided directly, 25 Dec 2026): what to say on a call,
// on one page. The same sections for every type of work, with Instagram's
// growth where there's Social Media work. It starts on the project it was
// opened from; the client's other projects, or all of them, are in Project.
const SHOWN = 8;
const num = (n: number) => n.toLocaleString("en-GB");
const signed = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `−${num(-n)}` : "0");
const dayMonth = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
const readingDay = (on: string) => dayMonth(new Date(`${on}T12:00:00`));
const formatLabel = (f: string | null) => (f ? (formatById(f)?.label ?? f) : "Other");

export function ClientReport({ projectId, clientId, clientName }: { projectId: string; clientId: string; clientName: string }) {
  const { data, error, dataUpdatedAt } = useClientReport(clientId);
  const { data: prefs } = useClientPreferences(clientId);
  const { data: connections } = useInstagramConnections();
  const instagram = connections?.find((c) => c.client_id === clientId);
  const [scope, setScope] = useState(projectId); // "" for all of them
  const [periodId, setPeriodId] = useState("30");

  const view = useMemo(() => {
    if (!data) return null;
    // "Now" is when it was read, so the page stays the same between renders.
    const now = new Date(dataUpdatedAt);
    const period = periodOf(periodId, now);
    const projects = scope ? data.projects.filter((p) => p.id === scope) : data.projects;
    return {
      now,
      period,
      report: buildReport(projects, data.posts, period, now),
      instagram: showsInstagram(projects),
      growth: growthIn(data.followers, period),
      savedFrom: data.followers[0]?.on ?? null,
    };
  }, [data, dataUpdatedAt, scope, periodId]);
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

  const r = view?.report;
  const contract = prefs?.contracted_posts_per_month ?? null;
  // A contract covers all of the client's posts, by the month.
  const vsContract = view?.period.month && !scope && contract !== null;
  const allWork = !scope;
  const overdue = r && view ? r.waiting.filter((w) => w.at && w.at < view.now).length : 0;

  return (
    <div className="pad report">
      <h1 className="h1">{clientName} Report</h1>
      <p className="sub">What we delivered, what&rsquo;s waiting on them and what&rsquo;s next. Only your team can open this page.</p>
      <div className="an-filters rp-filters">
        <label className="an-pick">
          <span>Period</span>
          <select aria-label="Period" value={periodId} onChange={(e) => setPeriodId(e.target.value)}>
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
          <select aria-label="Project" value={scope} onChange={(e) => setScope(e.target.value)}>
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
      </div>

      {error && <p className="autherr">{errorMessage(error, "Couldn't load the Report")}</p>}
      {!data && !error && <p className="sub">Frank is working…</p>}
      {view && r && (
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

          {view.instagram && (
            <Section title="Instagram Growth" sub={instagram ? `@${instagram.username}` : undefined}>
              {connections && !instagram ? (
                <p className="note">
                  Connect their account in{" "}
                  <ComputerLink className="inlink" href={`/clients/${clientId}/settings/instagram`}>
                    Client Settings → Instagram
                  </ComputerLink>{" "}
                  and Frank will save its followers every day.
                </p>
              ) : (
                <>
                  {instagram?.needs_reconnect_at && (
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
                      <FollowersChart key={periodId} readings={view.growth.readings} />
                    </>
                  ) : (
                    connections && (
                      <p className="rp-none">
                        {view.savedFrom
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

          <ReportNotes clientId={clientId} />
        </>
      )}
    </div>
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
