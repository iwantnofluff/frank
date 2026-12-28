-- 7. Cancel, a stage of its own after Live (direct instruction, 28 Dec
-- 2026). It was a status, in Internal Review by default (phase123, hidden
-- by phase143) or wherever a workspace had put it: one in Live counted as
-- live. Shown to the team and to clients, and never counted as approved,
-- live or delivered: everything here that read "5 or later" now says 5 or 6.

alter table creatives drop constraint creatives_stage_range;
alter table creatives add constraint creatives_stage_range check (stage between 1 and 7);
alter table stage_statuses drop constraint stage_statuses_stage_check;
alter table stage_statuses add constraint stage_statuses_stage_check check (stage between 1 and 7);

-- Whether a post was ever past Concept: one cancelled there still needs its
-- Concept approved when it comes back.
create or replace function was_past_concept(p_creative_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, extensions
as $$
  select exists (select 1 from creative_stage_events where creative_id = p_creative_id and to_stage between 2 and 6);
$$;
revoke all on function was_past_concept(uuid) from public, anon, authenticated;

-- Cancelling needs no approval rights; coming back to Approved or Live, or
-- past a Concept never approved, does.
create or replace function public.creatives_approval_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  if auth.uid() is null then
    return new;
  end if;
  if ((old.stage = 1 and new.stage between 2 and 6)
      or (old.stage not in (5, 6) and new.stage in (5, 6))
      or (old.stage = 7 and new.stage between 2 and 6 and not was_past_concept(new.id)))
     and not can_approve_project(new.project_id, auth.uid()) then
    raise exception 'You don''t have approval rights on this project. An Owner or Admin can switch them on in Project Settings.'
      using errcode = '42501';
  end if;
  return new;
end;
$function$;

create or replace function public.creatives_notify_client_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  if new.stage in (5, 6) and new.approved_at is not null
     and new.approved_at is distinct from old.approved_at
     and new.approved_by_email is not null
     and exists (
       select 1 from projects p join client_contacts cc on cc.client_id = p.client_id
       where p.id = new.project_id and cc.archived_at is null
         and lower(cc.email) = lower(new.approved_by_email)
     ) then
    perform notify_client_activity(new.id, 'client_approval', null);
  end if;
  return new;
end;
$function$;

create or replace function public.creatives_queue_slack_approval()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
begin
  if new.stage in (5, 6) and new.approved_at is not null
     and new.approved_at is distinct from old.approved_at
     and new.approved_by_email is not null
     and exists (
       select 1 from projects p join client_contacts cc on cc.client_id = p.client_id
       where p.id = new.project_id and cc.archived_at is null
         and lower(cc.email) = lower(new.approved_by_email)
     ) then
    perform slack_queue(new.id, 'client_approval', null);
  end if;
  return new;
end;
$function$;

-- A cancelled post's artwork is kept, in case it comes back.
create or replace function public.run_artwork_housekeeping(p_agency_id uuid DEFAULT NULL::uuid)
 RETURNS text[]
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  r record;
  v_keys text[] := '{}';
begin
  for r in
    select c.id from creatives c
    join projects p on p.id = c.project_id
    left join client_preferences cp on cp.client_id = p.client_id
    left join post_live_dates l on l.creative_id = c.id
    where c.stage in (5, 6)
      and c.scheduled_at is not null
      and coalesce(l.live_at, c.scheduled_at) < now() - make_interval(days => coalesce(cp.artwork_keep_days, 7))
      and creative_has_artwork(c.id)
      and (p_agency_id is null or c.agency_id = p_agency_id)
  loop
    v_keys := v_keys || strip_creative_artwork(r.id);
  end loop;

  for r in
    select c.id from creatives c
    join projects p on p.id = c.project_id
    join client_preferences cp on cp.client_id = p.client_id and cp.undated_artwork = 'remove'
    where c.stage in (5, 6)
      and c.scheduled_at is null
      and c.artwork_kept_at is null
      and coalesce(coalesce(c.publish_on, c.due_on)::timestamptz, c.approved_at) < now() - make_interval(days => cp.artwork_keep_days)
      and creative_has_artwork(c.id)
      and (p_agency_id is null or c.agency_id = p_agency_id)
  loop
    v_keys := v_keys || strip_creative_artwork(r.id);
  end loop;

  insert into notifications (agency_id, user_id, kind, creative_id)
  select c.agency_id, m.user_id, 'artwork_removal', c.id
  from creatives c
  join projects p on p.id = c.project_id
  left join client_preferences cp on cp.client_id = p.client_id
  join memberships m on m.agency_id = c.agency_id
    and m.client_id is null and m.removed_at is null and m.accepted_at is not null
    and m.role in ('primary_owner', 'owner', 'admin')
  where c.stage in (5, 6)
    and c.scheduled_at is null
    and c.artwork_kept_at is null
    and coalesce(cp.undated_artwork, 'ask') = 'ask'
    and coalesce(coalesce(c.publish_on, c.due_on)::timestamptz, c.approved_at) < now() - make_interval(days => coalesce(cp.artwork_keep_days, 7))
    and creative_has_artwork(c.id)
    and (p_agency_id is null or c.agency_id = p_agency_id)
  on conflict (user_id, kind, creative_id) where kind = 'artwork_removal' do nothing;

  return v_keys;
end;
$function$;

-- Found on Instagram, a post goes Live; one the team cancelled stays so.
create or replace function public.mark_posts_live(p_creative_ids uuid[])
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_moved int;
begin
  insert into notifications (agency_id, user_id, kind, creative_id)
  select c.agency_id, m.user_id, 'live_unapproved', c.id
  from creatives c
  join memberships m on m.agency_id = c.agency_id
    and m.client_id is null and m.removed_at is null and m.accepted_at is not null
    and m.role in ('primary_owner', 'owner', 'admin')
  where c.id = any(p_creative_ids) and c.stage < 5
  on conflict (user_id, creative_id) where kind = 'live_unapproved' do nothing;

  update creatives set stage = 6, exception = null
  where id = any(p_creative_ids) and stage not in (6, 7);
  get diagnostics v_moved = row_count;
  return v_moved;
end;
$function$;

create or replace function public.advance_creative_stage(p_creative_id uuid, p_direction text)
 RETURNS creatives
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_creative creatives%rowtype;
  v_kept boolean;
begin
  select * into v_creative from creatives where id = p_creative_id;
  if not found then
    raise exception 'creative not found';
  end if;
  if not is_agency_staff(v_creative.agency_id) then
    raise exception 'not permitted';
  end if;
  if not exists (
    select 1 from projects
    where projects.id = v_creative.project_id
      and projects.id in (select staff_visible_project_ids(v_creative.agency_id))
  ) then
    raise exception 'not permitted for this creative''s client';
  end if;

  if p_direction = 'to_internal' then
    if v_creative.stage = 3 then
      raise exception 'already at Internal Review';
    end if;
    update creatives
    set stage = 3, approved_at = null, approved_by_name = null, approved_by_email = null
    where id = p_creative_id
    returning * into v_creative;
  elsif p_direction = 'to_review' then
    if v_creative.stage = 4 then
      raise exception 'already at Client Review';
    end if;
    update creatives
    set stage = 4, approved_at = null, approved_by_name = null, approved_by_email = null
    where id = p_creative_id
    returning * into v_creative;
  elsif p_direction = 'to_approved' then
    if v_creative.stage = 5 then
      raise exception 'already approved';
    end if;
    v_kept := v_creative.stage = 6 or (v_creative.stage = 7 and v_creative.approved_at is not null);
    -- Back from Live (phase98/99), or from Cancel: still approved as it was.
    update creatives
    set stage = 5,
        exception = null,
        approved_at = coalesce(case when v_creative.stage in (6, 7) then v_creative.approved_at end, now()),
        approved_by_name = case when v_creative.stage in (6, 7) and v_creative.approved_at is not null then v_creative.approved_by_name else (select name from users where id = auth.uid()) end,
        approved_by_email = case when v_creative.stage in (6, 7) and v_creative.approved_at is not null then v_creative.approved_by_email else (select email from users where id = auth.uid()) end
    where id = p_creative_id
    returning * into v_creative;
    if not v_kept then
      insert into comments (creative_id, author_id, body, visibility)
      values (p_creative_id, auth.uid(), 'Approved', 'public');
    end if;
  elsif p_direction = 'to_live' then
    if v_creative.stage = 6 then
      raise exception 'already live';
    end if;
    update creatives
    set stage = 6, exception = null
    where id = p_creative_id
    returning * into v_creative;
  elsif p_direction = 'to_cancel' then
    if v_creative.stage = 7 then
      raise exception 'already cancelled';
    end if;
    update creatives
    set stage = 7, exception = null
    where id = p_creative_id
    returning * into v_creative;
  else
    raise exception 'unknown direction: %', p_direction;
  end if;

  return v_creative;
end;
$function$;

create or replace function public.set_creative_stage(p_creative_id uuid, p_stage integer, p_status_id uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v creatives%rowtype;
begin
  select * into v from creatives where id = p_creative_id;
  if not found then
    raise exception 'This post no longer exists';
  end if;
  if not is_agency_staff(v.agency_id) or not exists (
    select 1 from projects
    where id = v.project_id and client_id in (select staff_visible_client_ids(v.agency_id))
  ) then
    raise exception 'not permitted';
  end if;
  if p_stage not between 1 and 7 then
    raise exception 'unknown stage: %', p_stage;
  end if;
  if v.stage = 1 and p_stage between 2 and 6 then
    raise exception 'Approve the Concept first';
  end if;
  if v.stage = 7 and p_stage between 2 and 6 and not was_past_concept(v.id) then
    raise exception 'Its Concept was never approved. Move it back to Concept first';
  end if;

  if p_stage <> v.stage then
    if p_stage in (1, 2) then
      update creatives
      set stage = p_stage, approved_at = null, approved_by_name = null, approved_by_email = null
      where id = p_creative_id;
    else
      perform advance_creative_stage(p_creative_id, case p_stage
        when 3 then 'to_internal' when 4 then 'to_review' when 5 then 'to_approved' when 6 then 'to_live' else 'to_cancel' end);
    end if;
  end if;

  -- What was picked: a status, or the stage alone.
  update creatives set status_id = p_status_id where id = p_creative_id and status_id is distinct from p_status_id;
end;
$function$;

-- Never on a review link, nor in its feed.
create or replace function public.shared_link_allowed_creative_ids(v_link shared_links)
 RETURNS uuid[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select array_agg(id) from creatives
  where project_id = v_link.project_id
    and archived_at is null
    and stage <> 7
    and (scheduled_at is not null or due_on is not null)
    and (
      stage = 4
      or case v_link.scope
        when 'all' then true
        when 'pending' then false
        when 'one' then id = v_link.creative_id
        when 'pick' then id = any(v_link.picked_creatives)
        else false
      end
    );
$function$;

create or replace function public.get_shared_review_feed(p_token text, p_passcode text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare
  v_link shared_links%rowtype;
  v_allowed_ids uuid[];
  v_others boolean;
  v_feed jsonb;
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

  v_allowed_ids := coalesce(shared_link_allowed_creative_ids(v_link), '{}');
  select coalesce(cp.feed_shows_other_posts, true) into v_others
    from projects p left join client_preferences cp on cp.client_id = p.client_id
    where p.id = v_link.project_id;

  select coalesce(jsonb_agg(jsonb_build_object(
    -- Approved and Live posts the link doesn't share have their id too,
    -- for their artwork (signed by /api/shared-review), but never open.
    'id', case when cr.id = any(v_allowed_ids) or cr.stage >= 5 then cr.id end,
    'shared', cr.id = any(v_allowed_ids),
    'name', case when not (cr.id = any(v_allowed_ids)) and (cr.stage <= 3 or cr.stage >= 5) then cr.name end,
    'date', case when not (cr.id = any(v_allowed_ids)) and cr.stage >= 5
      then coalesce(cr.scheduled_at, coalesce(cr.publish_on, cr.due_on)::timestamptz) end,
    'stage', cr.stage,
    'language', cr.language,
    'reel', 'ig_reel' = any(case when cardinality(cr.formats) > 0 then cr.formats else array[cr.format] end)
  ) order by coalesce(cr.scheduled_at, coalesce(cr.publish_on, cr.due_on)::timestamptz) desc nulls first, cr.position), '[]'::jsonb)
  into v_feed
  from creatives cr
  where cr.project_id = v_link.project_id and cr.archived_at is null and cr.stage <> 7
    and not exists (select 1 from stage_statuses s where s.id = cr.status_id and s.hides_post)
    and (coalesce(v_others, true) or cr.id = any(v_allowed_ids))
    -- On the feed: some format that isn't a Story, or none yet.
    and exists (
      select 1 from unnest(case when cardinality(cr.formats) > 0 then cr.formats else array[cr.format] end) f
      where f is null or f not in (
        'ig_story', 'ig_story_static', 'ig_story_video', 'ig_series_static', 'ig_series_mixed',
        'fb_story', 'fb_story_static', 'fb_story_video', 'fb_series_static', 'fb_series_mixed',
        'wa_status', 'meta_story')
    );

  return jsonb_build_object('status', 'ok', 'feed', v_feed);
end;
$function$;

-- New workspaces: no Cancel among Internal Review's.
create or replace function public.seed_agency_statuses(p_agency_id uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
  insert into stage_statuses (agency_id, stage, label, position, hides_post)
  values
    (p_agency_id, 2, 'In Progress (Content)', 0, false),
    (p_agency_id, 2, 'In Progress (Creative)', 1, false),
    (p_agency_id, 3, 'Internal QC (Copy)', 0, false),
    (p_agency_id, 3, 'Internal QC (Creative)', 1, false),
    (p_agency_id, 3, 'Hold', 2, false)
$function$;

-- Every post on a Cancel status, in any stage and any list, moves to 7. A
-- status that says more ("Cancelled by client") moves with its posts.
do $$
declare
  s stage_statuses%rowtype;
  v_new uuid;
begin
  perform set_config('frank.quiet_status', 'on', true);
  for s in select * from stage_statuses where stage <> 7 and label ~* '^\s*cancel(l?ed)?\M' order by position loop
    v_new := null;
    if s.label !~* '^\s*cancel(l?ed)?\s*$' then
      insert into stage_statuses (agency_id, client_id, stage, label, position, created_by)
      values (s.agency_id, s.client_id, 7, s.label, s.position, s.created_by)
      returning id into v_new;
    end if;
    update creatives set stage = 7, exception = null, status_id = v_new where status_id = s.id;
    delete from stage_statuses where id = s.id;
  end loop;
  perform set_config('frank.quiet_status', '', true);
end;
$$;

-- A saved view showing every stage shows this one too.
update calendar_views
set filters = jsonb_set(filters, '{statuses}', (filters -> 'statuses') || '["7"]'::jsonb)
where jsonb_typeof(filters -> 'statuses') = 'array'
  and filters -> 'statuses' ?& array['1', '2', '3', '4', '5', '6']
  and not filters -> 'statuses' ? '7';
