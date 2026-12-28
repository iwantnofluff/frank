-- Phase 256 — Owners delete a project for good without archiving it first.
--
-- Direct instruction (28 Dec 2026): Delete Permanently shows in Project
-- Settings from the start. Still the Primary Owner and Owners only, and
-- still confirmed in the app by typing the name. A client is unchanged: it
-- has to be archived first. Only the archived check goes from phase74's
-- function; its grants stay as they are.
create or replace function delete_project_permanently(p_project_id uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_project projects%rowtype;
  v_purge record;
begin
  select * into v_project from projects where id = p_project_id;
  if not found then raise exception 'not found'; end if;
  if not is_agency_owner_or_above(v_project.agency_id) then raise exception 'not permitted'; end if;

  select * into v_purge from purge_projects(array[p_project_id]);
  return jsonb_build_object(
    'agency_id', v_project.agency_id,
    'creative_ids', to_jsonb(v_purge.creative_ids),
    'keys', to_jsonb(purge_unused_assets(v_purge.asset_ids))
  );
end;
$$;
