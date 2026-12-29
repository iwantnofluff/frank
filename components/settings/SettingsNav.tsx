"use client";

import { useState } from "react";
import Link from "next/link";
import { Collapse } from "@/components/ui/Collapse";
import { usePresence } from "@/hooks/use-presence";
import { NAV_ICONS, NAV_ICON_STROKE, NAV_ICON_VIEWBOX } from "@/lib/nav-icons";
import { SETTINGS_SECTIONS, settingsPageFor, type SettingsSection } from "@/lib/settings-nav";

function Chevron({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24">
      <path d={d} />
    </svg>
  );
}

// Settings' left panel (direct instruction: monday's admin layout, with the
// review page's collapsing panel as the reference). Sections open and close
// like monday's. The one you're in opens by itself and stays open while you
// look through the others, one at a time, so the menu always shows where you
// are (direct instruction, 29 Dec 2026). The whole panel
// collapses to a strip with the same toggle as the review page's
// (ReviewNav's .reviewnav-toggle).
// The admin area (admin.beingfrank.app) uses the same menu with its own
// sections (lib/admin/admin-nav.ts).
export function SettingsNav({
  pathname,
  sections = SETTINGS_SECTIONS,
  label = "Settings sections",
}: {
  pathname: string;
  sections?: SettingsSection[];
  label?: string;
}) {
  const current = settingsPageFor(pathname, sections);
  const [collapsed, setCollapsed] = useState(false);
  const here = current?.section.key;
  // Another section being looked through, and whether the one you're in has
  // been closed by hand.
  const [browsing, setBrowsing] = useState<string | null>(null);
  const [hereShut, setHereShut] = useState(false);
  // Arriving in another section (a link, the back button) opens it instead.
  const [openedFor, setOpenedFor] = useState(here);
  if (here && openedFor !== here) {
    setOpenedFor(here);
    setBrowsing(null);
    setHereShut(false);
  }
  const isOpen = (key: string) => (key === here ? !hereShut : key === browsing);
  const toggle = (key: string) => (key === here ? setHereShut((s) => !s) : setBrowsing((b) => (b === key ? null : key)));

  if (sections.every((s) => s.icon)) {
    return (
      <IconicNav
        sections={sections}
        label={label}
        current={current?.page.href ?? null}
        isOpen={isOpen}
        onToggle={toggle}
        collapsed={collapsed}
        onCollapse={() => setCollapsed((c) => !c)}
      />
    );
  }

  return (
    <nav className={`setnav${collapsed ? " collapsed" : ""}`} aria-label={label}>
      <button
        type="button"
        className="reviewnav-toggle"
        onClick={() => setCollapsed((c) => !c)}
        title={collapsed ? "Show settings menu" : "Hide settings menu"}
        aria-label={collapsed ? "Show settings menu" : "Hide settings menu"}
      >
        <Chevron d={collapsed ? "M9 18l6-6-6-6" : "M15 18l-6-6 6-6"} />
      </button>
      {!collapsed && (
        <div className="setnav-list">
          {sections.map((section) => {
            const opened = isOpen(section.key);
            return (
              <div key={section.key} className="setnav-sec">
                <button
                  type="button"
                  className="setnav-h"
                  aria-expanded={opened}
                  onClick={() => toggle(section.key)}
                >
                  {section.label}
                  <Chevron d={opened ? "M18 15l-6-6-6 6" : "M6 9l6 6 6-6"} />
                </button>
                <Collapse open={opened}>
                  <div className="setnav-pages">
                    {section.pages.map((page) => (
                      <Link
                        key={page.href}
                        href={page.href}
                        className="reviewnav-item setnav-item"
                        aria-current={current?.page.href === page.href}
                      >
                        {page.label}
                        {page.soon && <span className="setnav-soon">Soon</span>}
                      </Link>
                    ))}
                  </div>
                </Collapse>
              </div>
            );
          })}
          {/* Every page's name, unseen, so the menu is as wide as the
              longest whichever section is open (closed ones aren't drawn). */}
          <div className="setnav-pages setnav-sizer" aria-hidden="true">
            {sections.flatMap((section) =>
              section.pages.map((page) => (
                <span key={page.href} className="reviewnav-item setnav-sizer-item">
                  {page.label}
                  {page.soon && <span className="setnav-soon">Soon</span>}
                </span>
              )),
            )}
          </div>
        </div>
      )}
    </nav>
  );
}

// A menu whose every section has an icon (direct instruction: like the
// review page's section menu). Open, each section is its icon and name,
// with its pages under it; closed, the icons alone, and the open sections'
// pages as dots in the same rows, so nothing moves. Every row is a fixed
// height either way. The names ease in and out (hooks/use-presence.ts);
// the column is as wide as it needs, 20px past the longest name.
function IconicNav({
  sections,
  label,
  current,
  isOpen,
  onToggle,
  collapsed,
  onCollapse,
}: {
  sections: SettingsSection[];
  label: string;
  current: string | null;
  isOpen: (key: string) => boolean;
  onToggle: (key: string) => void;
  collapsed: boolean;
  onCollapse: () => void;
}) {
  const names = usePresence(!collapsed);
  const fade = (className = "") => `rn-label${className}${names.isOpen ? " is-open" : ""}`;
  return (
    <nav className={`setnav iconic${names.shown ? " named" : ""}`} aria-label={label}>
      <button
        type="button"
        className="reviewnav-toggle"
        onClick={onCollapse}
        title={collapsed ? "Show section names" : "Hide section names"}
        aria-label={collapsed ? "Show section names" : "Hide section names"}
        aria-expanded={!collapsed}
      >
        <Chevron d={collapsed ? "M9 18l6-6-6-6" : "M15 18l-6-6 6-6"} />
      </button>
      <div className="setnav-list">
        {sections.map((section) => {
          const opened = isOpen(section.key);
          return (
            <div key={section.key} className="setnav-sec">
              <button
                type="button"
                className="setnav-h"
                aria-expanded={opened}
                aria-label={section.label}
                title={collapsed || section.label.length > 16 ? section.label : undefined}
                onClick={() => onToggle(section.key)}
              >
                <svg
                  className="rn-ic"
                  viewBox={NAV_ICON_VIEWBOX[section.icon!]}
                  style={{ strokeWidth: NAV_ICON_STROKE[section.icon!] }}
                  aria-hidden="true"
                >
                  {NAV_ICONS[section.icon!].map((d) => (
                    <path key={d} d={d} />
                  ))}
                </svg>
                {names.shown && <span className={fade(" setnav-name")}>{section.label}</span>}
                {names.shown && (
                  <span className={fade(" setnav-chev")}>
                    <Chevron d={opened ? "M18 15l-6-6-6 6" : "M6 9l6 6 6-6"} />
                  </span>
                )}
              </button>
              <Collapse open={opened}>
                <div className="setnav-pages">
                  {section.pages.map((page) => (
                    <Link
                      key={page.href}
                      href={page.href}
                      className="reviewnav-item setnav-item"
                      aria-current={current === page.href}
                      aria-label={page.label}
                      title={collapsed ? page.label : undefined}
                    >
                      <span className="setnav-dot" aria-hidden="true">
                        {collapsed && <i />}
                      </span>
                      {names.shown && (
                        <span className={fade(" setnav-name")}>
                          {page.label}
                          {page.soon && <span className="setnav-soon">Soon</span>}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              </Collapse>
            </div>
          );
        })}
      </div>
    </nav>
  );
}

