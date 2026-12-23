-- Phase 234 — approval rights for a client's people, client-wide.
--
-- Decided directly (22 Dec 2026): a client person's right is set once for
-- the client, across all its projects (Client Settings → People), and a
-- project can still set its own (Project Settings → People, phase232).
-- A project's own choice stays when the client-wide one changes; Reset
-- on the project goes back to it. The team's right stays per project, on
-- unless switched off.
--
-- The client-wide right is memberships.approves_by_default (phase232).

-- Everyone's on a project, and where it comes from: 'project' (set on
-- this project), 'client' (a client person's client-wide right), or
-- 'team' (on, as for the whole team).
drop function if exists project_approval_rights(uuid);
create function project_approval_rights(p_project_id uuid)
returns table (user_id uuid, can_approve boolean, source text)
language plpgsql stable security definer set search_path = public, extensions as $$
declare
  a uuid;
  c uuid;
begin
  select agency_id, client_id into a, c from projects where id = p_project_id;
  if a is null or not is_agency_staff(a) then
    return;
  end if;
  return query
    select distinct on (m.user_id)
      m.user_id,
      can_approve_project(p_project_id, m.user_id),
      case
        when exists (select 1 from project_approvers pa where pa.project_id = p_project_id and pa.user_id = m.user_id) then 'project'
        when m.client_id is not null then 'client'
        else 'team'
      end
    from memberships m
    where m.agency_id = a and m.removed_at is null
      and (m.client_id is null or m.client_id = c)
    order by m.user_id, m.client_id nulls first;
end;
$$;
revoke all on function project_approval_rights(uuid) from public, anon;
grant execute on function project_approval_rights(uuid) to authenticated;

-- A client person's right across their client's projects. Owners and
-- Admins only.
create or replace function set_client_approver(p_membership_id uuid, p_can_approve boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  m memberships;
begin
  if auth.uid() is null then
    raise exception 'Sign in to change approval rights';
  end if;
  select * into m from memberships where id = p_membership_id and removed_at is null;
  if not found or not is_agency_admin(m.agency_id) then
    raise exception 'Only Owners and Admins change who can approve' using errcode = '42501';
  end if;
  if m.client_id is null then
    raise exception 'The team''s approval is set on each project';
  end if;
  update memberships set approves_by_default = p_can_approve where id = m.id;
end;
$$;
revoke all on function set_client_approver(uuid, boolean) from public, anon;
grant execute on function set_client_approver(uuid, boolean) to authenticated;

-- A project back to the client-wide right (or the team's on). Owners and
-- Admins only.
create or replace function clear_project_approver(p_project_id uuid, p_user_id uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  a uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to change approval rights';
  end if;
  select agency_id into a from projects where id = p_project_id;
  if a is null or not is_agency_admin(a) then
    raise exception 'Only Owners and Admins change who can approve' using errcode = '42501';
  end if;
  delete from project_approvers where project_id = p_project_id and user_id = p_user_id;
end;
$$;
revoke all on function clear_project_approver(uuid, uuid) from public, anon;
grant execute on function clear_project_approver(uuid, uuid) to authenticated;
