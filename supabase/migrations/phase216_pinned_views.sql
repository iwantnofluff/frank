-- Phase 216 — a pinned view on a project's table.
--
-- Decided directly (12 Dec 2026): someone on the team pins one saved view
-- per project, from the view's ⋯ menu (Pin View). It's theirs alone: for
-- them it sits first, before Main Table, with a pin, and the project opens
-- on it unless they're already on another view in that browser tab.
-- Pinning another replaces it. Views are the team's (calendar_views is
-- staff only), so pins are too. Deleting the view, the project or the
-- person takes the pin with it; a view taken off the project leaves it
-- unshown.

create table if not exists pinned_views (
  user_id uuid not null references users (id) on delete cascade,
  project_id uuid not null references projects (id) on delete cascade,
  view_id uuid not null references calendar_views (id) on delete cascade,
  agency_id uuid not null references agencies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
create index if not exists pinned_views_view on pinned_views (view_id);

-- Its workspace from the project, never from the caller.
drop trigger if exists pinned_views_set_agency_id on pinned_views;
create trigger pinned_views_set_agency_id
  before insert or update on pinned_views
  for each row execute function set_agency_id_from_project();

alter table pinned_views enable row level security;

drop policy if exists pinned_views_select on pinned_views;
create policy pinned_views_select on pinned_views
  for select using (user_id = (select auth.uid()));

drop policy if exists pinned_views_insert on pinned_views;
create policy pinned_views_insert on pinned_views
  for insert with check (
    user_id = (select auth.uid())
    and is_agency_staff(agency_id)
    and project_id in (select visible_project_ids(agency_id))
  );

drop policy if exists pinned_views_update on pinned_views;
create policy pinned_views_update on pinned_views
  for update using (user_id = (select auth.uid()))
  with check (
    user_id = (select auth.uid())
    and is_agency_staff(agency_id)
    and project_id in (select visible_project_ids(agency_id))
  );

drop policy if exists pinned_views_delete on pinned_views;
create policy pinned_views_delete on pinned_views
  for delete using (user_id = (select auth.uid()));

grant select, insert, update, delete on pinned_views to authenticated;
