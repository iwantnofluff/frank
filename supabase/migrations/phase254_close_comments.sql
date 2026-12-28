-- Phase 254 — Close a comment that isn't being acted on.
--
-- Asked directly (28 Dec 2026): Resolve says it was done; Close says it
-- won't be, by whom and, if they say, why. A closed comment is a resolved
-- one with this mark, so everything that leaves out what's resolved (the
-- open count, Client Feedback, the pins' glow) leaves it out too, and
-- Reopen brings either back. The team's only: a client may still resolve
-- or reopen their own.
alter table comments
  add column if not exists closed boolean not null default false,
  add column if not exists closed_reason text;

alter table comments drop constraint if exists comments_closed_reason_length;
alter table comments add constraint comments_closed_reason_length check (char_length(closed_reason) <= 200);

create or replace function comments_closed_guard()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  -- Open again: nothing left of it.
  if new.resolved_at is null then
    new.closed := false;
  end if;
  if not new.closed then
    new.closed_reason := null;
    return new;
  end if;
  new.closed_reason := nullif(btrim(new.closed_reason), '');
  if tg_op = 'INSERT' or new.closed is distinct from old.closed or new.closed_reason is distinct from old.closed_reason then
    if auth.uid() is not null then
      if not is_agency_staff(new.agency_id) then
        raise exception 'Only the team can close a comment' using errcode = '42501';
      end if;
      -- Its name is shown on it: whoever really did it.
      new.resolved_by := auth.uid();
    end if;
  end if;
  return new;
end;
$$;

-- After comments_set_agency_id, by name.
drop trigger if exists comments_zclosed_guard on comments;
create trigger comments_zclosed_guard
  before insert or update of closed, closed_reason, resolved_at on comments
  for each row execute function comments_closed_guard();

-- Activity says which it was. The rest of both feeds is as it was.
CREATE OR REPLACE FUNCTION public.project_activity_feed(p_project_id uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 60)
 RETURNS TABLE(at timestamp with time zone, kind text, by_user uuid, by_name text, creative_id uuid, creative_name text, detail jsonb)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions'
AS $function$
  with lim as (select least(greatest(p_limit, 1), 200) as n),
  posts as (
    select id, name, created_by, created_at, approved_by_name from creatives where project_id = p_project_id
  ),
  everything as (
    (select c.created_at as at, 'post_created'::text as kind, c.created_by as by_user, null::text as by_guest,
            c.id as creative_id, c.name as creative_name, '{}'::jsonb as detail
     from posts c
     where p_before is null or c.created_at < p_before
     order by 1 desc limit (select n from lim))
    union all
    (select e.at, 'stage', e.by_user, case when e.to_stage = 5 and e.by_user is null then c.approved_by_name end,
            c.id, c.name, jsonb_build_object('from', e.from_stage, 'to', e.to_stage, 'exception', e.exception)
     from creative_stage_events e join posts c on c.id = e.creative_id
     where e.from_stage is not null and (p_before is null or e.at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select v.created_at, 'artwork_version', v.created_by, null, c.id, c.name, jsonb_build_object('version', v.version_no)
     from creative_versions v join posts c on c.id = v.creative_id
     where p_before is null or v.created_at < p_before
     order by 1 desc limit (select n from lim))
    union all
    (select v.created_at, 'copy_version', v.created_by, null, c.id, c.name, jsonb_build_object('version', v.version_no)
     from copy_versions v join posts c on c.id = v.creative_id
     where p_before is null or v.created_at < p_before
     order by 1 desc limit (select n from lim))
    union all
    (select m.created_at, 'comment', m.author_id, m.guest_name, c.id, c.name,
            jsonb_build_object('internal', m.visibility = 'private', 'text', left(m.body, 140))
     from comments m join posts c on c.id = m.creative_id
     where m.deleted_at is null and (p_before is null or m.created_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select m.resolved_at, case when m.closed then 'comment_closed' else 'comment_resolved' end, m.resolved_by, null, c.id, c.name, jsonb_build_object('text', left(m.body, 140))
     from comments m join posts c on c.id = m.creative_id
     where m.resolved_at is not null and m.deleted_at is null and (p_before is null or m.resolved_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select l.created_at, 'link_shared', l.created_by, null, l.creative_id, (select name from posts where id = l.creative_id), '{}'::jsonb
     from shared_links l where l.project_id = p_project_id and (p_before is null or l.created_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select l.revoked_at, 'link_revoked', null, null, l.creative_id, (select name from posts where id = l.creative_id), '{}'::jsonb
     from shared_links l where l.project_id = p_project_id and l.revoked_at is not null and (p_before is null or l.revoked_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select a.at, a.kind, a.by_user, null, a.creative_id, coalesce((select name from posts where id = a.creative_id), a.detail->>'post'), a.detail
     from project_activity a where a.project_id = p_project_id and (p_before is null or a.at < p_before)
     order by 1 desc limit (select n from lim))
  )
  select e.at, e.kind, e.by_user, coalesce(u.name, e.by_guest), e.creative_id, e.creative_name, e.detail
  from everything e left join users u on u.id = e.by_user
  order by e.at desc
  limit (select n from lim);
$function$;

CREATE OR REPLACE FUNCTION public.my_activity_feed(p_project_id uuid DEFAULT NULL::uuid, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limit integer DEFAULT 40, p_client_id uuid DEFAULT NULL::uuid)
 RETURNS TABLE(at timestamp with time zone, kind text, by_user uuid, by_name text, creative_id uuid, creative_name text, detail jsonb, project_id uuid, project_name text, client_id uuid, client_name text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  with lim as (select least(greatest(coalesce(p_limit, 40), 1), 100) as n),
  mine as (
    select p.id, p.name, p.client_id, c.name as client_name
    from projects p
    join clients c on c.id = p.client_id
    where p.id in (select my_staff_visible_project_ids())
      and p.archived_at is null
      and (p_project_id is null or p.id = p_project_id)
      and (p_client_id is null or p.client_id = p_client_id)
  ),
  posts as (
    select c.id, c.name, c.project_id, c.created_by, c.created_at, c.approved_by_name
    from creatives c
    where c.project_id in (select id from mine)
  ),
  everything as (
    (select c.created_at as at, 'post_created'::text as kind, c.created_by as by_user, null::text as by_guest,
            c.id as creative_id, c.name as creative_name, '{}'::jsonb as detail, c.project_id
     from posts c
     where p_before is null or c.created_at < p_before
     order by 1 desc limit (select n from lim))
    union all
    (select e.at, 'stage', e.by_user, case when e.to_stage = 5 and e.by_user is null then c.approved_by_name end,
            c.id, c.name, jsonb_build_object('from', e.from_stage, 'to', e.to_stage, 'exception', e.exception), c.project_id
     from creative_stage_events e join posts c on c.id = e.creative_id
     where e.from_stage is not null and (p_before is null or e.at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select v.created_at, 'artwork_version', v.created_by, null, c.id, c.name, jsonb_build_object('version', v.version_no), c.project_id
     from creative_versions v join posts c on c.id = v.creative_id
     where p_before is null or v.created_at < p_before
     order by 1 desc limit (select n from lim))
    union all
    (select v.created_at, 'copy_version', v.created_by, null, c.id, c.name, jsonb_build_object('version', v.version_no), c.project_id
     from copy_versions v join posts c on c.id = v.creative_id
     where p_before is null or v.created_at < p_before
     order by 1 desc limit (select n from lim))
    union all
    (select m.created_at, 'comment', m.author_id, m.guest_name, c.id, c.name,
            jsonb_build_object('internal', m.visibility = 'private', 'text', left(m.body, 140)), c.project_id
     from comments m join posts c on c.id = m.creative_id
     where m.deleted_at is null and (p_before is null or m.created_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select m.resolved_at, case when m.closed then 'comment_closed' else 'comment_resolved' end, m.resolved_by, null, c.id, c.name, jsonb_build_object('text', left(m.body, 140)), c.project_id
     from comments m join posts c on c.id = m.creative_id
     where m.resolved_at is not null and m.deleted_at is null and (p_before is null or m.resolved_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select l.created_at, 'link_shared', l.created_by, null, l.creative_id, (select name from posts where id = l.creative_id), '{}'::jsonb, l.project_id
     from shared_links l where l.project_id in (select id from mine) and (p_before is null or l.created_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select l.revoked_at, 'link_revoked', null, null, l.creative_id, (select name from posts where id = l.creative_id), '{}'::jsonb, l.project_id
     from shared_links l where l.project_id in (select id from mine) and l.revoked_at is not null and (p_before is null or l.revoked_at < p_before)
     order by 1 desc limit (select n from lim))
    union all
    (select a.at, a.kind, a.by_user, null, a.creative_id, coalesce((select name from posts where id = a.creative_id), a.detail->>'post'), a.detail, a.project_id
     from project_activity a where a.project_id in (select id from mine) and (p_before is null or a.at < p_before)
     order by 1 desc limit (select n from lim))
  )
  select e.at, e.kind, e.by_user, coalesce(u.name, e.by_guest), e.creative_id, e.creative_name, e.detail, m.id, m.name, m.client_id, m.client_name
  from everything e
  join mine m on m.id = e.project_id
  left join users u on u.id = e.by_user
  order by e.at desc
  limit (select n from lim);
$function$;

