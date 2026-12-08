-- Phase 205 — each team member's role type, and projects showing it.
--
-- Decided directly (8 Dec 2026): a role type, picked from a fixed list of
-- broad kinds so different job titles fit (a Copywriter is Content, a Video
-- Editor Production), kept with the person beside their designation. Asked
-- when they join a team, once on sign-in for anyone without one, and
-- changed on My Profile. Every project shows it as their role there unless
-- a role is set for them on that project (project_roles, phase85), which
-- still overrides it for that project alone.
--
-- And (decided directly): every role typed on projects so far is cleared,
-- so all show role types, a copy of them kept first.

alter table users add column if not exists team_role text
  check (team_role in ('account_management', 'strategy', 'content', 'design', 'production', 'marketing', 'leadership', 'other'));

-- The roles as they were, to put back if wanted. Nobody reads it through
-- the app: RLS on, no policies.
create table if not exists project_roles_before_phase205 as select * from project_roles;
alter table project_roles_before_phase205 enable row level security;

delete from project_roles;

notify pgrst, 'reload schema';
