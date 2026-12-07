-- Phase 199 — a saved view on more than one project.
--
-- Decided directly (7 Dec 2026): someone shares a view they made with other
-- projects they're part of, from My Profile → My Views, or adds one of
-- their views to a project from its Views +. It stays one view (decided
-- directly): saved over on any of its projects, every one of them gets the
-- change; taken off one, it stays on the others. Only a person's own views
-- are theirs to add.
--
-- Which projects a view is on is now this list, not calendar_views'
-- project_id (phase96), which stays as the project it was made on. Every
-- view with a project is put on it here, now and as it's made. Views from
-- before phase96 (no project) stay on every project of their kind.

create table calendar_view_projects (
  view_id uuid not null references calendar_views (id) on delete cascade,
  project_id uuid not null references projects (id) on delete cascade,
  agency_id uuid not null references agencies (id),
  added_by uuid references users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (view_id, project_id)
);
create index calendar_view_projects_project on calendar_view_projects (project_id);

create trigger calendar_view_projects_set_agency_id
  before insert or update of project_id on calendar_view_projects
  for each row execute function set_agency_id_from_project();
create trigger zz_read_only_guard before insert or update or delete on calendar_view_projects
  for each row execute function block_writes_when_read_only();

-- A view goes only on a project of its own kind and workspace: a Content
-- Planner's columns mean nothing on a Project's table.
create or replace function calendar_view_projects_guard()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if not exists (
    select 1
    from calendar_views v
    join projects p on p.id = new.project_id
    where v.id = new.view_id
      and v.agency_id = p.agency_id
      and v.table_type = p.delivery::text
  ) then
    raise exception 'That view is for the other kind of project'
      using errcode = '22023';
  end if;
  return new;
end;
$$;
create trigger calendar_view_projects_guard
  before insert or update on calendar_view_projects
  for each row execute function calendar_view_projects_guard();

-- The team reads which projects a view is on. Adding one: your own view,
-- onto a project you can see. Taking one off: a project you can see, or
-- your own view.
alter table calendar_view_projects enable row level security;
create policy calendar_view_projects_select on calendar_view_projects
  for select using (is_agency_staff(agency_id));
create policy calendar_view_projects_insert on calendar_view_projects
  for insert with check (
    is_agency_staff(agency_id)
    and project_id in (select my_staff_visible_project_ids())
    and exists (select 1 from calendar_views v where v.id = view_id and v.created_by = auth.uid())
  );
create policy calendar_view_projects_delete on calendar_view_projects
  for delete using (
    is_agency_staff(agency_id)
    and (
      project_id in (select my_staff_visible_project_ids())
      or exists (select 1 from calendar_views v where v.id = view_id and v.created_by = auth.uid())
    )
  );

-- A view is on the project it's made on (or saved over from, as a view
-- from before phase96 becomes that project's).
create or replace function calendar_views_on_project()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if new.project_id is not null then
    insert into calendar_view_projects (view_id, project_id, added_by)
    values (new.id, new.project_id, new.created_by)
    on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger calendar_views_on_project
  after insert or update of project_id on calendar_views
  for each row execute function calendar_views_on_project();

insert into calendar_view_projects (view_id, project_id, added_by)
select v.id, v.project_id, v.created_by
from calendar_views v
join projects p on p.id = v.project_id and p.delivery::text = v.table_type
where v.project_id is not null
on conflict do nothing;

notify pgrst, 'reload schema';
