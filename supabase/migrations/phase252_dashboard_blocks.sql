-- Phase 252 — three more blocks on the team's Dashboard.
--
-- Decided directly (27 Dec 2026): what's due soon with no artwork or copy,
-- the client's comments still open, and what's ready to check. Two reads
-- for the team, each for the projects they can see, worked out once a
-- query rather than once a row (phase183's lesson).

-- 1. What each unapproved post has. Its artwork may be a file, a Final
--    Asset link, or, on a Review type, a link in one of the project's own
--    link columns (a website's Live or Staging). A Review type's copy is
--    optional, so never missing.
create or replace function dashboard_post_content()
returns table (creative_id uuid, has_artwork boolean, has_copy boolean, copy_optional boolean)
language sql stable security definer set search_path = public, extensions as $$
  with mine as (
    select p.id, p.agency_id,
           p.delivery = 'continuous' and exists (
             select 1 from project_types t
             where t.agency_id = p.agency_id and t.delivery = p.delivery and t.name = p.type
               and t.columns ->> 'workflow' = 'review'
           ) as review
    from projects p
    where p.id in (select my_staff_visible_project_ids()) and p.archived_at is null
  )
  select c.id,
         exists (select 1 from creative_versions v where v.creative_id = c.id)
           or exists (select 1 from creative_asset_links l where l.creative_id = c.id)
           or (m.review and exists (
             select 1 from custom_columns cc
             where cc.project_id = c.project_id and cc.type = 'links' and cc.archived_at is null
               and coalesce(c.cx -> cc.key, 'null'::jsonb) not in ('null'::jsonb, '[]'::jsonb, '""'::jsonb)
           )),
         exists (select 1 from copy_versions v where v.creative_id = c.id),
         m.review
  from creatives c
  join mine m on m.id = c.project_id
  where c.stage < 5 and c.archived_at is null;
$$;
revoke all on function dashboard_post_content() from public, anon;
grant execute on function dashboard_post_content() to authenticated;

-- 2. The client's comments still open: a thread not resolved that the
--    client has written in (signed in, by a review link, or logged for them
--    by the team), with the last thing they said and whether the team has
--    replied since. What a post's approval leaves isn't feedback; and
--    approving a post settles what was said before it, going live all of it.
create or replace function open_client_feedback()
returns table (
  comment_id uuid, creative_id uuid, body text, said_at timestamptz,
  who text, logged_by text, client_source text, replied boolean
)
language sql stable security definer set search_path = public, extensions as $$
  with threads as (
    select t.id, t.creative_id, t.agency_id,
           case when c.stage >= 5 then c.approved_at end as settled_at
    from comments t
    join creatives c on c.id = t.creative_id
    where t.creative_id in (select my_staff_creative_ids())
      and t.parent_id is null and t.resolved_at is null and t.deleted_at is null
      and c.stage < 6 and c.published_at is null and c.archived_at is null
  ),
  said as (
    select t.id as thread_id, t.settled_at, m.*,
           m.for_client or m.author_id is null or exists (
             select 1 from memberships s
             where s.agency_id = t.agency_id and s.user_id = m.author_id and s.client_id is not null
           ) as clients
    from threads t
    join comments m on (m.id = t.id or m.parent_id = t.id) and m.deleted_at is null
  ),
  latest as (
    select distinct on (thread_id) *
    from said
    where clients
      and body not in ('Client Approved', 'Client Approved Concept', 'Approved via shared review link.')
      and (settled_at is null or created_at > settled_at)
    order by thread_id, created_at desc
  )
  select l.id, l.creative_id, l.body, l.created_at,
         case when l.for_client then null else coalesce(l.guest_name, u.name) end,
         case when l.for_client then u.name end,
         l.client_source,
         exists (select 1 from said r where r.thread_id = l.thread_id and not r.clients and r.created_at > l.created_at)
  from latest l
  left join users u on u.id = l.author_id;
$$;
revoke all on function open_client_feedback() from public, anon;
grant execute on function open_client_feedback() to authenticated;
