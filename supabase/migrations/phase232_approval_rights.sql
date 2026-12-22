-- Phase 232 — approval rights per person, per project.
--
-- Asked directly (22 Dec 2026): "for any projects, I want to be able to
-- assign approval rights to people. This can be a switch next to their
-- names in project settings. By default all agency internal staff are
-- given rights (switched on). Clients that get invited have to have theirs
-- turned on." Decided directly:
-- - The right covers Approve Concept and the final Approve (approving on
--   the client's behalf too), and any other way of moving a post to
--   Approved or past it (the Status pill, the Board): every route that
--   moves a post out of Concept, or to Approved or Live from before it.
-- - Client people already invited keep approving, on their client's
--   projects now and to come (memberships.approves_by_default); people
--   invited from now on start without it.
-- - A review link's Approve follows the right of the person whose email
--   is given.
-- - The client-wide "Clients can approve" (client_preferences) still
--   applies over everyone on the client.
-- Owners and Admins switch it, from Project Settings → People.

-- A client person's right where no project says otherwise. The team's is
-- always on unless a project says otherwise; this column is ignored for
-- them.
alter table memberships add column if not exists approves_by_default boolean not null default false;
update memberships set approves_by_default = true
where client_id is not null and removed_at is null and not approves_by_default;

-- A project's own say for a person, only once switched.
create table if not exists project_approvers (
  project_id uuid not null references projects (id) on delete cascade,
  user_id uuid not null references users (id) on delete cascade,
  agency_id uuid not null references agencies (id) on delete cascade,
  can_approve boolean not null,
  set_by uuid references users (id) on delete set null,
  set_at timestamptz not null default now(),
  primary key (project_id, user_id)
);
create index if not exists project_approvers_user on project_approvers (user_id);

drop trigger if exists project_approvers_set_agency_id on project_approvers;
create trigger project_approvers_set_agency_id
  before insert or update on project_approvers
  for each row execute function set_agency_id_from_project();
drop trigger if exists zz_read_only_guard on project_approvers;
create trigger zz_read_only_guard before insert or update or delete on project_approvers
  for each row execute function block_writes_when_read_only();

alter table project_approvers enable row level security;
drop policy if exists project_approvers_select on project_approvers;
create policy project_approvers_select on project_approvers
  for select using (user_id = (select auth.uid()) or is_agency_staff(agency_id));
-- Written only through set_project_approver.

-- Whether someone can approve on a project: the project's say, else on for
-- the team and the client's people invited before phase232.
create or replace function can_approve_project(p_project_id uuid, p_user_id uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    (select pa.can_approve from project_approvers pa where pa.project_id = p_project_id and pa.user_id = p_user_id),
    exists (
      select 1 from memberships m
      join projects p on p.id = p_project_id and p.agency_id = m.agency_id
      where m.user_id = p_user_id
        and m.accepted_at is not null and m.removed_at is null
        and (m.client_id is null or (m.client_id = p.client_id and m.approves_by_default))
    )
  )
$$;
revoke all on function can_approve_project(uuid, uuid) from public, anon, authenticated;

-- Mine, to show or hide the Approve buttons.
create or replace function i_can_approve(p_project_id uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select auth.uid() is not null and can_approve_project(p_project_id, auth.uid())
$$;
revoke all on function i_can_approve(uuid) from public, anon;
grant execute on function i_can_approve(uuid) to authenticated;

-- Everyone's on a project, for its People list. The team's only.
create or replace function project_approval_rights(p_project_id uuid)
returns table (user_id uuid, can_approve boolean)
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
    select distinct m.user_id, can_approve_project(p_project_id, m.user_id)
    from memberships m
    where m.agency_id = a and m.removed_at is null
      and (m.client_id is null or m.client_id = c);
end;
$$;
revoke all on function project_approval_rights(uuid) from public, anon;
grant execute on function project_approval_rights(uuid) to authenticated;

-- Switching someone: Owners and Admins, for someone in the workspace (the
-- team, or the project's client's people).
create or replace function set_project_approver(p_project_id uuid, p_user_id uuid, p_can_approve boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  a uuid;
  c uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to change approval rights';
  end if;
  select agency_id, client_id into a, c from projects where id = p_project_id;
  if a is null or not is_agency_admin(a) then
    raise exception 'Only Owners and Admins change who can approve' using errcode = '42501';
  end if;
  if not exists (
    select 1 from memberships m
    where m.user_id = p_user_id and m.agency_id = a and m.removed_at is null
      and (m.client_id is null or m.client_id = c)
  ) then
    raise exception 'They aren''t on this project''s team or client';
  end if;
  insert into project_approvers (project_id, user_id, agency_id, can_approve, set_by, set_at)
  values (p_project_id, p_user_id, a, p_can_approve, auth.uid(), now())
  on conflict (project_id, user_id)
  do update set can_approve = excluded.can_approve, set_by = excluded.set_by, set_at = excluded.set_at;
end;
$$;
revoke all on function set_project_approver(uuid, uuid, boolean) from public, anon;
grant execute on function set_project_approver(uuid, uuid, boolean) to authenticated;

-- Every route that approves goes through a post's stage: out of Concept,
-- or to Approved (or Live) from before it. A signed-in person making that
-- move needs the right; the review link (no one signed in) checks the
-- email's person itself, below.
create or replace function creatives_approval_guard()
returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if ((old.stage = 1 and new.stage >= 2) or (old.stage < 5 and new.stage >= 5))
     and not can_approve_project(new.project_id, auth.uid()) then
    raise exception 'You don''t have approval rights on this project. An Owner or Admin can switch them on in Project Settings.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists creatives_approval_guard on creatives;
create trigger creatives_approval_guard
  before update of stage on creatives
  for each row execute function creatives_approval_guard();

-- The review link: only someone with the right approves.
create or replace function submit_shared_approval(p_token text, p_passcode text, p_creative_id uuid, p_guest_name text, p_guest_email text)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_link shared_links%rowtype;
  v_comment_id uuid;
  v_name text;
begin
  select * into v_link from shared_links
  where token = p_token and revoked_at is null
    and (expires_at is null or expires_at > now());
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;
  if not v_link.can_approve then
    return jsonb_build_object('status', 'not_allowed');
  end if;
  if exists (
    select 1 from projects p join client_preferences cp on cp.client_id = p.client_id
    where p.id = v_link.project_id and not cp.client_can_approve
  ) then
    return jsonb_build_object('status', 'not_allowed');
  end if;
  if v_link.requires_passcode
     and (p_passcode is null or crypt(p_passcode, v_link.passcode_hash) <> v_link.passcode_hash) then
    return jsonb_build_object('status', 'passcode_required');
  end if;
  if p_guest_name is null or trim(p_guest_name) = '' then
    return jsonb_build_object('status', 'name_required');
  end if;
  -- Only the client's own people (phase77).
  v_name := shared_link_contact_name(v_link, p_guest_email);
  if v_name is null then
    return jsonb_build_object('status', 'not_on_client');
  end if;
  if not coalesce(p_creative_id = any(shared_link_allowed_creative_ids(v_link)), false) then
    return jsonb_build_object('status', 'not_allowed');
  end if;
  -- Before Client Review, nothing to approve yet (phase150); after it,
  -- already approved, as before.
  if exists (select 1 from creatives where id = p_creative_id and stage < 4) then
    return jsonb_build_object('status', 'not_at_review');
  end if;
  -- Only someone with approval rights on the project (phase232), once
  -- there is something to approve.
  if not exists (
    select 1 from users u
    join memberships m on m.user_id = u.id
    join projects p on p.id = v_link.project_id
    where lower(u.email) = lower(btrim(p_guest_email))
      and m.client_id = p.client_id and m.removed_at is null
      and can_approve_project(p.id, u.id)
  ) then
    return jsonb_build_object('status', 'not_approver');
  end if;

  -- A post already Live stays Live (phase99).
  update creatives
  set stage = greatest(stage, 5),
      exception = null,
      approved_at = now(),
      approved_by_name = v_name,
      approved_by_email = lower(btrim(p_guest_email))
  where id = p_creative_id
    and (stage < 5 or approved_at is null);
  if not found then
    return jsonb_build_object('status', 'ok', 'already_approved', true);
  end if;

  insert into comments (creative_id, body, guest_name, guest_email, visibility)
  values (
    p_creative_id, 'Approved via shared review link.',
    v_name, lower(btrim(p_guest_email)), 'public'
  )
  returning id into v_comment_id;

  return jsonb_build_object('status', 'ok', 'comment_id', v_comment_id);
end;
$$;


-- The review link's people, each with whether they can approve.
CREATE OR REPLACE FUNCTION public.get_shared_review(p_token text, p_passcode text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_link shared_links%rowtype;
  v_allowed_ids uuid[];
  v_project jsonb;
  v_creatives jsonb;
  v_client_id uuid;
  v_contacts jsonb;
begin
  select * into v_link from shared_links where token = p_token and revoked_at is null;

  if not found or (v_link.expires_at is not null and v_link.expires_at <= now()) then
    return jsonb_build_object('status', 'not_found');
  end if;

  if v_link.requires_passcode then
    if p_passcode is null or p_passcode = '' then
      return jsonb_build_object('status', 'passcode_required');
    end if;
    if crypt(p_passcode, v_link.passcode_hash) <> v_link.passcode_hash then
      return jsonb_build_object('status', 'passcode_required', 'invalid', true);
    end if;
  end if;

  v_allowed_ids := shared_link_allowed_creative_ids(v_link);

  select p.client_id, jsonb_build_object('id', p.id, 'name', p.name, 'delivery', p.delivery)
    into v_client_id, v_project
    from projects p where p.id = v_link.project_id;

  select coalesce(jsonb_agg(jsonb_build_object(
      'id', cc.id, 'name', cc.name, 'email', cc.email,
      -- Whether they can approve here (phase232), so the link can say so
      -- before they try.
      'can_approve', exists (
        select 1 from users u
        join memberships m on m.user_id = u.id
        where lower(u.email) = lower(cc.email)
          and m.client_id = v_client_id and m.removed_at is null
          and can_approve_project(v_link.project_id, u.id)
      )) order by cc.name), '[]'::jsonb)
    into v_contacts
    from client_contacts cc
    where cc.client_id = v_client_id and cc.archived_at is null;

  select coalesce(jsonb_agg(c order by c.position), '[]'::jsonb) into v_creatives
  from (
    select
      cr.id, cr.name, cr.format, cr.stage, cr.exception, cr.position,
      cr.scheduled_at, cr.destination, cr.approved_at,
      (
        select jsonb_build_object(
          'version_no', cv.version_no, 'storage_key', a.storage_key,
          'mime_type', a.mime_type, 'filename', a.filename
        )
        from creative_versions cv join assets a on a.id = cv.asset_id
        where cv.creative_id = cr.id order by cv.version_no desc limit 1
      ) as asset,
      (
        select jsonb_build_object('version_no', cpv.version_no, 'fields', cpv.fields)
        from copy_versions cpv
        where cpv.creative_id = cr.id order by cpv.version_no desc limit 1
      ) as copy,
      (
        -- Public, non-deleted only — this is the strip that matters. Private
        -- comments and anything soft-deleted are never fetched, so there is
        -- no "filter it out before sending" step for a bug to skip.
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', cm.id,
          'author_name', coalesce(u.name, cm.guest_name),
          'body', cm.body,
          'created_at', cm.created_at
        ) order by cm.created_at), '[]'::jsonb)
        from comments cm left join users u on u.id = cm.author_id
        where cm.creative_id = cr.id and cm.visibility = 'public' and cm.deleted_at is null
      ) as comments
    from creatives cr
    where cr.id = any(v_allowed_ids)
  ) c;

  return jsonb_build_object(
    'status', 'ok',
    'scope', v_link.scope,
    'can_approve', v_link.can_approve,
    'project', v_project,
    'creatives', v_creatives,
    'contacts', v_contacts
  );
end;
$function$;
