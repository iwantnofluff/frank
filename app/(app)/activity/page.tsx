"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useIsStaff } from "@/hooks/use-is-staff";
import { useMyActivity, useMyActivityClients, type MyActivityRow } from "@/hooks/use-my-activity";
import { useActivitySide } from "@/hooks/use-activity-side";
import { WhoFrom } from "@/components/ui/WhoFrom";
import { activityLine, namesPost } from "@/lib/project-activity";
import { errorMessage } from "@/lib/errors";

// Activity (decided directly, 5 Dec 2026), from the phone's bar: everything
// happening across the projects I'm part of, newest first, a card a day as
// a project's own Activity log has them, each line saying which client and
// project. All, then a pill a client (decided directly, 5 Dec 2026: clients,
// not projects) to see just theirs. The team's only.
function dayLabel(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return "Today";
  if (d.toDateString() === yesterday.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
}
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

export default function ActivityPage() {
  const { isStaff, isPending } = useIsStaff();
  const [client, setClient] = useState<string | null>(null);
  const clients = useMyActivityClients(isStaff);
  const q = useMyActivity(client, isStaff);
  const rows = useMemo(() => q.data?.pages.flat() ?? [], [q.data]);
  // More as the foot of the list comes into view.
  const foot = useRef<HTMLDivElement>(null);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  useEffect(() => {
    const el = foot.current;
    if (!el || !hasNextPage) return;
    const seen = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting) && !isFetchingNextPage) void fetchNextPage();
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  if (isPending) return <div className="pad" />;
  if (!isStaff) {
    return (
      <div className="pad">
        <div className="empty">
          <b>Activity is your agency&rsquo;s</b>
        </div>
      </div>
    );
  }

  const days: { day: string; rows: MyActivityRow[] }[] = [];
  for (const r of rows) {
    const day = dayLabel(r.at);
    if (days[days.length - 1]?.day === day) days[days.length - 1].rows.push(r);
    else days.push({ day, rows: [r] });
  }

  return (
    <div className="pad activity-page">
      {/* No title on a phone (direct instruction, 5 Dec 2026). */}
      <div className="pageh phone-hide">
        <h1 className="h1">Activity</h1>
        <p className="sub">What&rsquo;s happening across the projects you&rsquo;re part of.</p>
      </div>
      <div className="chips activity-pills" role="group" aria-label="Clients">
        <button type="button" className="chip" aria-pressed={client === null} onClick={() => setClient(null)}>
          All
        </button>
        {(clients.data ?? []).map((c) => (
          <button key={c.id} type="button" className="chip" aria-pressed={client === c.id} onClick={() => setClient(c.id)}>
            {c.name}
          </button>
        ))}
      </div>
      {q.isPending ? (
        <p className="pj-empty">Frank is working…</p>
      ) : q.isError ? (
        <p className="pj-err">{errorMessage(q.error, "Couldn't load the activity")}</p>
      ) : !rows.length ? (
        <p className="pj-empty">Nothing has happened {client ? "for this client" : "in your projects"} yet.</p>
      ) : (
        <div className="pj-activity">
          {days.map((d) => (
            <section className="panel pj-daycard" key={d.day} aria-label={d.day}>
              <div className="panel-h">
                <b>{d.day}</b>
                <span className="sync">{d.rows.length}</span>
              </div>
              {d.rows.map((r, i) => (
                <ActivityItem row={r} showClient={client === null} key={`${r.at}-${r.kind}-${i}`} />
              ))}
            </section>
          ))}
          <div ref={foot} className="activity-foot">
            {isFetchingNextPage ? "Loading…" : hasNextPage ? "" : "That's everything."}
          </div>
        </div>
      )}
    </div>
  );
}

// A line as the project's own log words it, then its client (under All)
// and project, tapping through to the post or the project.
function ActivityItem({ row, showClient }: { row: MyActivityRow; showClient: boolean }) {
  const line = activityLine(row);
  const from = useActivitySide()(row, row.client_name);
  const post = namesPost(row.kind, row.creative_name) ? row.creative_name : null;
  return (
    <div className="pj-act">
      <p>
        {line.who && <><WhoFrom name={line.who} from={from} />{" "}</>}
        {line.before}
        {post &&
          (row.creative_id ? (
            <Link href={`/creatives/${row.creative_id}`} className="pj-post">
              {post}
            </Link>
          ) : (
            <span className="pj-post">{post}</span>
          ))}
        {line.after}
        <Link href={`/projects/${row.project_id}`} className="activity-project">
          {showClient ? `${row.client_name} · ${row.project_name}` : row.project_name}
        </Link>
      </p>
      <span className="pj-time">{timeOf(row.at)}</span>
    </div>
  );
}
