-- Phase 258 — the Dashboard's To Do by the position a person holds.
--
-- Decided directly (29 Dec 2026): each person's list follows their role
-- type, a post with a lot of open comments comes up the list, and a Team
-- lead sees their role's work across every project they can open.

-- 1. A team lead. A label for whose list shows what: it opens nothing the
--    person couldn't already see.
alter table memberships add column if not exists is_lead boolean not null default false;

-- Set by Owners and Admins, for anyone on the team, themselves and the
-- Primary Owner included: memberships_update (phase49) only reaches the
-- people below you, and is about access, which this isn't.
create or replace function set_team_lead(p_membership_id uuid, p_lead boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_agency uuid;
begin
  select agency_id into v_agency from memberships
  where id = p_membership_id and client_id is null and removed_at is null;
  if v_agency is null or not is_agency_admin(v_agency) then
    raise exception 'Only Owners and Admins can set who leads a team' using errcode = '42501';
  end if;
  update memberships set is_lead = coalesce(p_lead, false) where id = p_membership_id;
end;
$$;
revoke all on function set_team_lead(uuid, boolean) from public, anon;
grant execute on function set_team_lead(uuid, boolean) to authenticated;

-- 2. What each unapproved post has (phase252), with whether its concept is
--    written and the comments still open on it: every one in a thread not
--    Done or Closed, replies included, an approval's own note not. A thread
--    is about the copy or the artwork by what it's pinned to, else by what
--    Frank read it as (issue_category); the rest are about either.
drop function if exists dashboard_post_content();
create function dashboard_post_content()
returns table (
  creative_id uuid, has_artwork boolean, has_copy boolean, copy_optional boolean,
  has_concept boolean, open_comments int, copy_comments int, artwork_comments int
)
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
  ),
  posts as (
    select c.*, m.review from creatives c join mine m on m.id = c.project_id
    where c.stage < 5 and c.archived_at is null
  ),
  threads as (
    select t.id, t.creative_id,
           case
             when t.anchor ->> 'type' = 'highlight' then 'copy'
             when t.anchor ->> 'type' in ('pin', 'region', 'time') then 'artwork'
             when t.issue_category in ('copy_clarity', 'tone_and_brand', 'factual_error', 'claim_or_compliance') then 'copy'
             when t.issue_category = 'craft_and_layout' then 'artwork'
           end as about
    from comments t
    where t.creative_id in (select id from posts)
      and t.parent_id is null and t.resolved_at is null and t.deleted_at is null
  ),
  said as (
    select t.creative_id,
           count(*)::int as n,
           (count(*) filter (where t.about = 'copy'))::int as copy_n,
           (count(*) filter (where t.about = 'artwork'))::int as artwork_n
    from threads t
    join comments m on (m.id = t.id or m.parent_id = t.id) and m.deleted_at is null
    where m.body not in ('Approved', 'Client Approved', 'Approved Concept', 'Client Approved Concept', 'Approved via shared review link.')
    group by t.creative_id
  )
  select c.id,
         exists (select 1 from creative_versions v where v.creative_id = c.id)
           or exists (select 1 from creative_asset_links l where l.creative_id = c.id)
           or (c.review and exists (
             select 1 from custom_columns cc
             where cc.project_id = c.project_id and cc.type = 'links' and cc.archived_at is null
               and coalesce(c.cx -> cc.key, 'null'::jsonb) not in ('null'::jsonb, '[]'::jsonb, '""'::jsonb)
           )),
         exists (select 1 from copy_versions v where v.creative_id = c.id),
         c.review,
         coalesce(btrim(c.concept), '') <> '',
         coalesce(s.n, 0), coalesce(s.copy_n, 0), coalesce(s.artwork_n, 0)
  from posts c
  left join said s on s.creative_id = c.id;
$$;
revoke all on function dashboard_post_content() from public, anon;
grant execute on function dashboard_post_content() to authenticated;

-- 3. The new steps can be put on Hold too.
alter table todo_put_off drop constraint if exists todo_put_off_kind_check;
alter table todo_put_off add constraint todo_put_off_kind_check
  check (kind in ('changes', 'reply', 'comments', 'concept', 'content', 'finish', 'check', 'send', 'chase'));
