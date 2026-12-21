-- Phase 231 — a project's view tabs in an order of the team's choosing.
--
-- Asked directly (21 Dec 2026): "Can the views on the tables also be
-- draggable". Decided directly: one order per project, shared by the whole
-- team; anyone on the team drags; Main stays first (and a person's pinned
-- view first for them, phase216). Until a project's views are dragged they
-- sit by name, as before; a view added after a drag goes after the ones
-- placed.
--
-- The order is the view's place on that project (calendar_view_projects,
-- phase199), so a view shared with several projects can sit differently
-- on each. Set only through set_view_order, which checks the project is
-- the caller's.

alter table calendar_view_projects add column if not exists position integer;

create or replace function set_view_order(p_project_id uuid, p_view_ids uuid[])
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  a uuid;
  n integer;
begin
  if auth.uid() is null then
    raise exception 'Sign in to arrange views';
  end if;
  select agency_id into a from projects where id = p_project_id;
  if a is null or not (p_project_id in (select staff_visible_project_ids(a))) then
    raise exception 'You can''t arrange this project''s views' using errcode = '42501';
  end if;
  update calendar_view_projects l
  set position = o.i
  from unnest(p_view_ids) with ordinality as o(view_id, i)
  where l.project_id = p_project_id
    and l.view_id = o.view_id;
  get diagnostics n = row_count;
  if n = 0 and coalesce(array_length(p_view_ids, 1), 0) > 0 then
    raise exception 'None of those views are on this project';
  end if;
end;
$$;
revoke all on function set_view_order(uuid, uuid[]) from public, anon;
grant execute on function set_view_order(uuid, uuid[]) to authenticated;
