-- Activity's pills are clients (decided directly, 5 Dec 2026, in place of
-- projects): my_activity_feed (phase194) takes a client as well, and says
-- which client each line is for. The same rows, visibility and speed: still
-- worked out once, over the projects the person is on the team of.

drop function if exists my_activity_feed(uuid, timestamptz, int);

create or replace function my_activity_feed(
  p_project_id uuid default null,
  p_before timestamptz default null,
  p_limit int default 40,
  p_client_id uuid default null
)
returns table (
  at timestamptz,
  kind text,
  by_user uuid,
  by_name text,
  creative_id uuid,
  creative_name text,
  detail jsonb,
  project_id uuid,
  project_name text,
  client_id uuid,
  client_name text
)
language sql stable security definer set search_path = public, extensions as $$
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
    (select m.resolved_at, 'comment_resolved', m.resolved_by, null, c.id, c.name, jsonb_build_object('text', left(m.body, 140)), c.project_id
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
$$;

revoke all on function my_activity_feed(uuid, timestamptz, int, uuid) from public, anon;
grant execute on function my_activity_feed(uuid, timestamptz, int, uuid) to authenticated;
