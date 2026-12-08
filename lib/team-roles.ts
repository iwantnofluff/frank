// A team member's role type (phase205, decided directly 8 Dec 2026): broad
// kinds, so different job titles fit (a Copywriter is Content, a Video
// Editor Production). Picked when they join, once on sign-in if they have
// none, and on My Profile. A project shows it as their role there unless
// one's set for them on that project (project_roles).
export const TEAM_ROLES = [
  { id: "account_management", label: "Account Management" },
  { id: "strategy", label: "Strategy" },
  { id: "content", label: "Content" },
  { id: "design", label: "Design" },
  { id: "production", label: "Production" },
  { id: "marketing", label: "Marketing" },
  { id: "leadership", label: "Leadership" },
  { id: "other", label: "Other" },
] as const;

export type TeamRole = (typeof TEAM_ROLES)[number]["id"];

export function teamRoleLabel(id: string | null | undefined): string | null {
  return TEAM_ROLES.find((r) => r.id === id)?.label ?? null;
}

export function isTeamRole(id: unknown): id is TeamRole {
  return TEAM_ROLES.some((r) => r.id === id);
}
