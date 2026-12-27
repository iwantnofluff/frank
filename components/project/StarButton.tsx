"use client";

import { useToggleStar } from "@/hooks/use-starred-projects";
import { useToggleClientStar } from "@/hooks/use-starred-clients";

interface Props {
  name: string;
  starred: boolean;
  className?: string;
}

// Star a project, or unstar it (phase213, decided directly 11 Dec 2026):
// after its name on its client's page, shown on hover, and always once
// starred. Starred projects sit on the left rail below a separator, and in
// the Dashboard's Favourites.
export function StarButton({ projectId, ...props }: Props & { projectId: string }) {
  const toggle = useToggleStar();
  return (
    <Star
      {...props}
      where="your rail and Dashboard"
      pending={toggle.isPending}
      onToggle={() => toggle.mutate({ projectId, starred: props.starred })}
    />
  );
}

// The same for a client (phase251), on Clients and the Dashboard: the same two places.
export function ClientStarButton({ clientId, ...props }: Props & { clientId: string }) {
  const toggle = useToggleClientStar();
  return <Star {...props} where="your rail and Dashboard" pending={toggle.isPending} onToggle={() => toggle.mutate({ id: clientId, starred: props.starred })} />;
}

// Inside a row that's a link, so its own click goes no further. The star
// is drawn here: a plain five-pointed one (no star in the prototype).
function Star({ name, starred, className, where, pending, onToggle }: Props & { where: string; pending: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className={`starbtn${className ? ` ${className}` : ""}`}
      aria-pressed={starred}
      aria-label={starred ? `Unstar ${name}` : `Star ${name}`}
      title={starred ? `Starred: on ${where}. Click to unstar.` : `Star it, to keep it on ${where}`}
      disabled={pending}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onToggle();
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" />
      </svg>
    </button>
  );
}
