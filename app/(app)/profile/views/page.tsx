"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useIsStaff } from "@/hooks/use-is-staff";
import {
  useAddViewToProjects,
  useMyProjectsForViews,
  useMyViews,
  useRemoveViewFromProject,
  useSetViewPrivate,
  type CalendarViewRow,
  type CalendarViewTableType,
} from "@/hooks/use-calendar-views";
import { SettingsHead } from "@/components/settings/SettingsHead";
import { errorMessage } from "@/lib/errors";

const KINDS: { type: CalendarViewTableType; label: string }[] = [
  { type: "scheduled", label: "Content Planner views" },
  { type: "continuous", label: "Project views" },
];

type Project = { id: string; name: string; delivery: CalendarViewTableType; client: string };

// My Profile → My Views (phase199, decided directly 7 Dec 2026): the views
// you've made, each with the projects it's on, to put on more of the
// projects you're part of or take off one. It stays one view: saved over
// on any of its projects, all of them get the change. The team's only, as
// views are.
export default function MyViewsPage() {
  const { isStaff, isPending } = useIsStaff();
  const router = useRouter();
  useEffect(() => {
    if (!isPending && !isStaff) router.replace("/profile");
  }, [isPending, isStaff, router]);
  const enabled = isStaff && !isPending;
  const { data: views, isLoading, isError } = useMyViews(enabled);
  const { data: projects } = useMyProjectsForViews(enabled);
  return (
    <div className="pad narrow">
      <SettingsHead
        title="My Views"
        description="The views you've saved on your projects' tables. Add one to your other projects to use the same layout there; it stays one view, so a change saved on any of them shows on all."
      />
      {isError && <p className="autherr">Couldn&rsquo;t load your views</p>}
      {!isLoading && views && views.length === 0 && (
        <p className="sub">You haven&rsquo;t saved a view yet. Save one from the + beside Main Table on a project&rsquo;s table.</p>
      )}
      {!isLoading &&
        views &&
        KINDS.map(({ type, label }) => {
          const list = views.filter((v) => v.table_type === type);
          if (!list.length) return null;
          return (
            <section className="panel" key={type} role="group" aria-label={label}>
              <div className="panel-h">
                <b>{label}</b>
              </div>
              <div className="ps-body">
                {list.map((v) => (
                  <MyView key={v.id} view={v} projects={(projects ?? []).filter((p) => p.delivery === type)} />
                ))}
              </div>
            </section>
          );
        })}
    </div>
  );
}

function MyView({ view, projects }: { view: CalendarViewRow; projects: Project[] }) {
  const add = useAddViewToProjects();
  const remove = useRemoveViewFromProject();
  const setPrivate = useSetViewPrivate();
  // Ticked at once, put back if it doesn't save.
  const [priv, setPriv] = useState(view.private);
  const [privWas, setPrivWas] = useState(view.private);
  if (view.private !== privWas) {
    setPrivWas(view.private);
    setPriv(view.private);
  }
  const [picking, setPicking] = useState(false);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const on = view.project_ids
    .map((id) => projects.find((p) => p.id === id))
    .filter((p): p is Project => !!p);
  // On a project you're no longer part of: counted, not named.
  const elsewhere = view.project_ids.length - on.length;
  const offered = projects.filter((p) => !view.project_ids.includes(p.id));
  const error = add.error ?? remove.error ?? setPrivate.error;
  return (
    <div className="myview" role="group" aria-label={view.name}>
      <div className="myview-h">
        <b>{view.name}</b>
        {/* Public or private (phase200): private, it's yours alone. */}
        <label className="intog view-private" title="Only you see a private view">
          <input
            type="checkbox"
            checked={priv}
            disabled={setPrivate.isPending}
            onChange={(e) => {
              const next = e.target.checked;
              setPriv(next);
              setPrivate.mutate({ id: view.id, private: next }, { onError: () => setPriv(!next) });
            }}
          />
          Private
        </label>
        <span className="grow" />
        {!picking && offered.length > 0 && (
          <button
            type="button"
            className="btn sm"
            onClick={() => {
              add.reset();
              setChosen(new Set());
              setPicking(true);
            }}
          >
            Add to Projects
          </button>
        )}
      </div>
      <div className="myview-on">
        {on.length === 0 && elsewhere === 0 && <span className="sub">Not on any project.</span>}
        {on.map((p) => (
          <span className="myview-p" key={p.id}>
            <Link href={`/projects/${p.id}`}>
              {p.client} · {p.name}
            </Link>
            <button
              type="button"
              className="myview-x"
              aria-label={`Take ${view.name} off ${p.name}`}
              title="Take it off this project"
              disabled={remove.isPending}
              onClick={() => remove.mutate({ viewId: view.id, projectId: p.id })}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M7 7l10 10M17 7L7 17" />
              </svg>
            </button>
          </span>
        ))}
        {elsewhere > 0 && (
          <span className="sub">
            and {elsewhere} project{elsewhere === 1 ? "" : "s"} you&rsquo;re no longer part of
          </span>
        )}
      </div>
      {picking && (
        <div className="myview-pick" role="group" aria-label={`Add ${view.name} to projects`}>
          {offered.map((p) => (
            <label key={p.id} className="myview-opt">
              <input
                type="checkbox"
                checked={chosen.has(p.id)}
                onChange={() =>
                  setChosen((s) => {
                    const next = new Set(s);
                    if (next.has(p.id)) next.delete(p.id);
                    else next.add(p.id);
                    return next;
                  })
                }
              />
              {p.client} · {p.name}
            </label>
          ))}
          <div className="myview-acts">
            <button
              type="button"
              className="btn primary sm"
              disabled={!chosen.size || add.isPending}
              onClick={() => add.mutate({ viewId: view.id, projectIds: [...chosen] }, { onSuccess: () => setPicking(false) })}
            >
              {add.isPending ? "Adding…" : chosen.size > 1 ? `Add to ${chosen.size} Projects` : "Add"}
            </button>
            <button type="button" className="btn sm" onClick={() => setPicking(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}
      {error && <p className="autherr">{errorMessage(error, "Couldn't change that")}</p>}
    </div>
  );
}
