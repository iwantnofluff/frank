"use client";

import { useDisplayScale } from "@/components/app-shell/DisplaySize";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { TEAM_ROLES } from "@/lib/team-roles";

interface Person {
  id: string;
  name: string;
  // Their role on the project, shown after the name (direct instruction,
  // 8 Dec 2026), in the list and on their chip.
  role?: string | null;
  // Their team (role type), to group the list by.
  team?: string | null;
}

const NO_TEAM = "No team";

// The rest of the team, under their teams in the workspace's order, anyone
// with none last; one group, unheaded, when nobody's team is known.
function groupByTeam(people: Person[]): { team: string | null; people: Person[] }[] {
  if (!people.some((p) => p.team)) return people.length ? [{ team: null, people }] : [];
  const order: string[] = [...TEAM_ROLES.map((r) => r.label)];
  const groups = new Map<string, Person[]>();
  for (const p of people) {
    const t = p.team || NO_TEAM;
    if (!groups.has(t)) groups.set(t, []);
    groups.get(t)!.push(p);
  }
  const rank = (t: string) => (t === NO_TEAM ? 1e6 : order.indexOf(t) === -1 ? 1e5 : order.indexOf(t));
  return [...groups.entries()]
    .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([team, people]) => ({ team, people }));
}

// A post's Team (phase87, direct instruction: several people, not one
// Lead): who's on it as chips, in the order picked, each removable, and
// "+ Add someone" opening the rest of the team with a search, grouped by
// team (direct instruction, 15 Dec 2026), the same pattern as a project's
// People. Drawn on the page itself, so a window's or table's scrolling box
// can't clip it.
export function TeamPicker({
  id,
  options,
  value,
  onChange,
  compact = false,
}: {
  id?: string;
  options: Person[];
  value: string[];
  onChange: (ids: string[]) => void;
  // In a table cell: smaller, on one line.
  compact?: boolean;
}) {
  const nameOf = (uid: string) => options.find((o) => o.id === uid)?.name ?? "Someone";
  const roleOf = (uid: string) => options.find((o) => o.id === uid)?.role ?? null;
  const rest = options.filter((o) => !value.includes(o.id));
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  // Below the button (top), or above it (bottom), so a shorter list after
  // a search still sits on the button.
  const [place, setPlace] = useState<{ left: number; width: number; maxHeight: number; top?: number; bottom?: number } | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);

  // Matched on name, role or team.
  const q = query.trim().toLowerCase();
  const groups = useMemo(
    () => groupByTeam(rest.filter((p) => !q || [p.name, p.role, p.team].some((s) => s?.toLowerCase().includes(q)))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [options, value, q],
  );
  const flat = groups.flatMap((g) => g.people);

  const close = (focusBack = true) => {
    setOpen(false);
    setQuery("");
    if (focusBack) button.current?.focus();
  };
  const pick = (uid: string) => {
    onChange([...value, uid]);
    close();
  };

  // Under the button, as far down as there's room for; above it when
  // there's more room there. Again as anything scrolls, so it stays with
  // the button (a window still scrolling to its section as it opened shut
  // it before).
  const scale = useDisplayScale();
  const placeIt = () => {
    if (!button.current) return;
    const r = button.current.getBoundingClientRect();
    const width = Math.max(r.width, 280 * scale);
    const left = Math.max(8, Math.min(r.left, window.innerWidth - width - 8));
    const below = window.innerHeight - r.bottom - 16;
    const above = r.top - 16;
    setPlace(
      below >= 240 || below >= above
        ? { left, width, top: r.bottom + 4, maxHeight: Math.max(160, below) }
        : { left, width, bottom: window.innerHeight - r.top + 4, maxHeight: above },
    );
  };
  useLayoutEffect(() => {
    if (open) placeIt();
  }, [open]);
  useEffect(() => {
    if (open && place) search.current?.focus();
  }, [open, place]);
  // The one moved to by the keys kept in view.
  useEffect(() => {
    pop.current?.querySelector(".teampop-opt.on")?.scrollIntoView({ block: "nearest" });
  }, [active]);

  // Closed by a click elsewhere; kept on its button as the page scrolls.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => {
      if (!pop.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) close(false);
    };
    const moved = (e: Event) => {
      if (!pop.current?.contains(e.target as Node)) placeIt();
    };
    document.addEventListener("mousedown", away);
    window.addEventListener("scroll", moved, true);
    return () => {
      document.removeEventListener("mousedown", away);
      window.removeEventListener("scroll", moved, true);
    };
  }, [open]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (flat.length) setActive((a) => (a + (e.key === "ArrowDown" ? 1 : flat.length - 1)) % flat.length);
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (flat[active]) pick(flat[active].id);
    } else if (e.key === "Escape") {
      // This list only, not the window it's in.
      e.preventDefault();
      e.stopPropagation();
      close();
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  return (
    // With everyone on the post there's no + Add to go to: the field itself
    // takes the focus then, so Update Team still lands on it.
    <div className={`teampick${compact ? " compact" : ""}`} id={rest.length ? undefined : id} tabIndex={rest.length ? undefined : -1}>
      {value.map((uid) => (
        <span className="tchip" key={uid}>
          {nameOf(uid)}
          {roleOf(uid) && <span className="tchip-role">({roleOf(uid)})</span>}
          <button
            type="button"
            aria-label={`Take ${nameOf(uid)} off this post`}
            onClick={() => onChange(value.filter((v) => v !== uid))}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </span>
      ))}
      {rest.length > 0 && (
        <button
          ref={button}
          id={id}
          type="button"
          className={`${compact ? "ecell one" : "bin one"} teampick-add`}
          aria-label="Add someone to this post's team"
          aria-haspopup="listbox"
          aria-expanded={open}
          onClick={() => (open ? close() : setOpen(true))}
        >
          {compact ? "+ Add" : value.length ? "+ Add someone" : "Nobody yet: + Add someone"}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      )}
      {open &&
        createPortal(
          <div
            ref={pop}
            className="teampop"
            style={place ?? { visibility: "hidden" }}
            onKeyDown={onKey}
          >
            <input
              ref={search}
              className="teampop-search"
              type="search"
              placeholder="Search the team"
              aria-label="Search the team"
              aria-controls={`${id ?? "team"}-list`}
              aria-activedescendant={flat[active] ? `${id ?? "team"}-opt-${flat[active].id}` : undefined}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
            />
            <div className="teampop-list" id={`${id ?? "team"}-list`} role="listbox" aria-label="Add someone to this post's team">
              {groups.map((g) => (
                <div key={g.team ?? "all"} role="group" aria-label={g.team ?? undefined}>
                  {g.team && (
                    <div className="teampop-head" aria-hidden="true">
                      {g.team}
                    </div>
                  )}
                  {g.people.map((p) => {
                    const i = flat.indexOf(p);
                    return (
                      <div
                        key={p.id}
                        id={`${id ?? "team"}-opt-${p.id}`}
                        role="option"
                        aria-selected={i === active}
                        className={`teampop-opt${i === active ? " on" : ""}`}
                        onMouseEnter={() => setActive(i)}
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => pick(p.id)}
                      >
                        {p.name}
                        {/* A role set for them on the project; their team
                            is the heading already. */}
                        {p.role && p.role !== p.team && <span className="teampop-role">({p.role})</span>}
                      </div>
                    );
                  })}
                </div>
              ))}
              {!flat.length && <div className="teampop-none">Nobody matches &ldquo;{query.trim()}&rdquo;</div>}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
