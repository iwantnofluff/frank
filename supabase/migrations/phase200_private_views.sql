-- Phase 200 — a saved view, public or private.
--
-- Decided directly (7 Dec 2026): a view can be private, seen by the person
-- who made it only, wherever they've put it (phase199); public, as every
-- view was, the team on its projects seeing and changing it. A new view is
-- public unless made private (decided directly), and every view so far
-- stays public. Only its maker makes it private or public again; nobody
-- else sees, changes or deletes a private one.

alter table calendar_views add column if not exists private boolean not null default false;

alter policy calendar_views_select on calendar_views
  using (is_agency_staff(agency_id) and (not private or created_by = auth.uid()));
alter policy calendar_views_insert on calendar_views
  with check (is_agency_staff(agency_id) and (not private or created_by = auth.uid()));
alter policy calendar_views_update on calendar_views
  using (is_agency_staff(agency_id) and (not private or created_by = auth.uid()));
alter policy calendar_views_delete on calendar_views
  using (is_agency_staff(agency_id) and (not private or created_by = auth.uid()));

-- Public or private is its maker's to say.
create or replace function calendar_views_private_guard()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if new.private is distinct from old.private and auth.uid() is not null and old.created_by <> auth.uid() then
    raise exception 'Only the view''s maker can make it public or private'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger calendar_views_private_guard
  before update of private on calendar_views
  for each row execute function calendar_views_private_guard();

notify pgrst, 'reload schema';
