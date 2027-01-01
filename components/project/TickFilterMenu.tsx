"use client";

import { scaled } from "@/lib/display-size";
import { useEffect, useRef, useState } from "react";
import { usePresence } from "@/hooks/use-presence";
import { useViewportFit } from "@/hooks/use-viewport-fit";
import { pickedLabel, togglePicked } from "@/lib/post-filters";

// Platform and Format in a table's Filters (direct instruction, 28 Dec
// 2026: any number at once, working as Status and Language do): All at the
// top, then every one there is, used here or not. Null is All.
// One greyed has nothing it could show with what the other list has ticked:
// drawn unticked, and back as it was when the other list allows it.
export function TickFilterMenu<K extends string>({
  name,
  options,
  value,
  greyed = [],
  greyedWhy,
  onChange,
}: {
  name: string; // "Platform"
  options: { value: K; label: string }[];
  value: K[] | null;
  greyed?: K[];
  greyedWhy?: string; // on hover
  onChange: (next: K[] | null) => void;
}) {
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const pop = usePresence(anchor);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useViewportFit(ref, pop.shown, { side: "below", gap: 4, align: "end" });

  useEffect(() => {
    if (!anchor) return;
    function onMouseDown(e: MouseEvent) {
      const t = e.target as Node;
      if (ref.current?.contains(t) || triggerRef.current?.contains(t)) return;
      setAnchor(null);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setAnchor(null);
    }
    document.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [anchor]);

  const row = (label: React.ReactNode, on: boolean, onClick: () => void, key?: string, off = false) => (
    <button type="button" key={key} className="cpr" role="checkbox" aria-checked={on} disabled={off} title={off ? greyedWhy : undefined} onClick={onClick}>
      <span className={`cbx${on ? " on" : ""}`}>
        <svg viewBox="0 0 24 24">
          <path d="M20 6L9 17l-5-5" />
        </svg>
      </span>
      <span className="cn">{label}</span>
    </button>
  );

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="sort sortbtn"
        aria-label={name}
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setAnchor((prev) => (prev ? null : rect));
        }}
      >
        {pickedLabel(name, options, value, greyed)}
      </button>
      {pop.shown && (
        <div className={`colpop on fmtpop tickpop motion${pop.isOpen ? " is-open" : ""}`} ref={ref} role="dialog" aria-label={`${name}s`} style={{ width: scaled(220) }}>
          <div className="cp-b">
            {row(<b>All {name}s</b>, value === null, () => onChange(value === null ? [] : null))}
            {options.map((o) => {
              const off = greyed.includes(o.value);
              return row(o.label, !off && (value === null || value.includes(o.value)), () => onChange(togglePicked(options, value, o.value)), o.value, off);
            })}
          </div>
          <div className="fmtpop-f">
            <button type="button" className="btn primary sm" onClick={() => setAnchor(null)}>
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
}
