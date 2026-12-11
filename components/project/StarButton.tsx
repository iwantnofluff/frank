"use client";

import { useToggleStar } from "@/hooks/use-starred-projects";

// Star a project, or unstar it (phase213, decided directly 11 Dec 2026):
// after its name on its client's page and on the rail, shown on hover, and
// always once starred. Starred projects sit on the left rail below a
// separator. Inside a row that's a link, so its own click goes no further.
// The star is drawn here: a plain five-pointed one (no star in the
// prototype).
export function StarButton({ projectId, name, starred, className }: { projectId: string; name: string; starred: boolean; className?: string }) {
  const toggle = useToggleStar();
  return (
    <button
      type="button"
      className={`starbtn${className ? ` ${className}` : ""}`}
      aria-pressed={starred}
      aria-label={starred ? `Unstar ${name}` : `Star ${name}`}
      title={starred ? "Starred: on your rail. Click to unstar." : "Star it, to keep it on your rail"}
      disabled={toggle.isPending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        toggle.mutate({ projectId, starred });
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
      </svg>
    </button>
  );
}
