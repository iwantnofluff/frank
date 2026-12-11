-- Phase 213 — projects starred, shown on the rail.
--
-- Decided directly (11 Dec 2026): each person stars their own projects
-- (after a project's name on its client's page, or on the rail), and the
-- starred ones sit on the left rail below a separator, in the order
-- starred; up to 8 show before the list scrolls. A star is the person's
-- alone, in the workspace the project is in. It shows only while they can
-- still see the project (visible_project_ids), so one taken off them drops
-- out; deleting the project or the person takes the star with it.

create table if not exists starred_projects (
  user_id uuid not null references users (id) on delete cascade,
  project_id uuid not null references projects (id) on delete cascade,
  agency_id uuid not null references agencies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index if not exists starred_projects_user on starred_projects (user_id, agency_id, created_at);

-- Its workspace from the project, never from the caller.
drop trigger if exists starred_projects_set_agency_id on starred_projects;
create trigger starred_projects_set_agency_id
  before insert on starred_projects
  for each row execute function set_agency_id_from_project();

alter table starred_projects enable row level security;

drop policy if exists starred_projects_select on starred_projects;
create policy starred_projects_select on starred_projects
  for select using (
    user_id = (select auth.uid())
    and agency_id in (select current_agency_ids())
    and project_id in (select visible_project_ids(agency_id))
  );

drop policy if exists starred_projects_insert on starred_projects;
create policy starred_projects_insert on starred_projects
  for insert with check (
    user_id = (select auth.uid())
    and agency_id in (select current_agency_ids())
    and project_id in (select visible_project_ids(agency_id))
  );

drop policy if exists starred_projects_delete on starred_projects;
create policy starred_projects_delete on starred_projects
  for delete using (user_id = (select auth.uid()));

grant select, insert, delete on starred_projects to authenticated;
