-- Phase 201 — only a view's maker, or an Owner, deletes, renames or takes
-- it off a project.
--
-- Decided directly (7 Dec 2026): until now anyone on the team could delete,
-- rename or take off a project someone else's public view (phase199/200).
-- Owners only, besides its maker, for all three (decided directly). Saving
-- a public view's columns and filters over it stays open to the team; only
-- its name is guarded.

-- Deleting: your own, or an Owner a public one.
alter policy calendar_views_delete on calendar_views
  using (
    is_agency_staff(agency_id)
    and (created_by = auth.uid() or (not private and is_agency_owner_or_above(agency_id)))
  );

-- Taking it off a project: your own view, or an Owner on a project they can see.
alter policy calendar_view_projects_delete on calendar_view_projects
  using (
    is_agency_staff(agency_id)
    and (
      exists (select 1 from calendar_views v where v.id = view_id and v.created_by = auth.uid())
      or (is_agency_owner_or_above(agency_id) and project_id in (select my_staff_visible_project_ids()))
    )
  );

-- Renaming: its maker or an Owner. Said plainly, not a silent no-op.
create or replace function calendar_views_rename_guard()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if new.name is distinct from old.name
    and auth.uid() is not null
    and old.created_by <> auth.uid()
    and not is_agency_owner_or_above(old.agency_id) then
    raise exception 'Only the view''s maker or an Owner can rename it'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger calendar_views_rename_guard
  before update of name on calendar_views
  for each row execute function calendar_views_rename_guard();
