"use client";

import { ALL_SECTIONS, ICONS, type ReviewSection } from "./ReviewNav";

// A post page's sections as icons in its header, after the Status (direct
// instruction), each named on hover; the selected one blue on the light
// blue square. A review link keeps its own column (ReviewNav).
export function SectionRail({
  active,
  onSelect,
  sections = ALL_SECTIONS,
}: {
  active: ReviewSection;
  onSelect: (section: ReviewSection) => void;
  sections?: typeof ALL_SECTIONS;
}) {
  return (
    <nav className="secrail tray" aria-label="Review sections">
      {sections.map((s) => (
        <button
          key={s.id}
          type="button"
          className="secrail-item"
          aria-current={active === s.id}
          aria-label={s.label}
          onClick={() => onSelect(s.id)}
        >
          <span className="secrail-ic">
            <svg viewBox="0 0 1200 1200" aria-hidden="true">
              {ICONS[s.id]}
            </svg>
          </span>
          <span className="secrail-label" aria-hidden="true">
            {s.label}
          </span>
        </button>
      ))}
    </nav>
  );
}
