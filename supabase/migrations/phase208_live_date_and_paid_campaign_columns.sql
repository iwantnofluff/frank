-- Phase 208 — a Live Date the team enters, and Paid Campaign's columns.
--
-- Decided directly (11 Dec 2026): a Live Date column, for posts Frank
-- can't find live itself (Meta and YouTube ad campaigns). It is the post's
-- one live date (post_live_dates, phase98): entering it sets that date,
-- which Analytics and the post's title read too. One Frank found on
-- Instagram is kept and can't be entered over. Entering a date doesn't
-- change the post's stage, and leaving Live doesn't take an entered date
-- away (only the moment Live was set by hand, 'manual', goes then).

alter table post_live_dates drop constraint if exists post_live_dates_source_check;
alter table post_live_dates add constraint post_live_dates_source_check
  check (source in ('instagram', 'manual', 'entered'));

-- The team sets or clears a post's live date (a day; stored at midday UTC
-- so it reads as that day anywhere). Refused for anyone not on the post's
-- agency's team, and for a date Frank found on Instagram.
create or replace function set_post_live_date(p_creative_id uuid, p_on date)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  c record;
  v_source text;
begin
  select id, agency_id, scheduled_at into c from creatives where id = p_creative_id;
  if c.id is null or not is_agency_staff(c.agency_id) then
    raise exception 'Only the team can set a post''s live date' using errcode = '42501';
  end if;
  select source into v_source from post_live_dates where creative_id = p_creative_id;
  if v_source = 'instagram' then
    raise exception 'Frank found this post live on Instagram, so its live date is set' using errcode = '22023';
  end if;
  if p_on is null then
    delete from post_live_dates where creative_id = p_creative_id and source <> 'instagram';
    return;
  end if;
  insert into post_live_dates (creative_id, agency_id, live_at, scheduled_at, source)
  values (c.id, c.agency_id, (p_on + time '12:00') at time zone 'UTC', c.scheduled_at, 'entered')
  on conflict (creative_id) do update
    set live_at = excluded.live_at, scheduled_at = excluded.scheduled_at, source = 'entered', matched_at = now();
end;
$$;
revoke execute on function set_post_live_date(uuid, date) from public, anon;
grant execute on function set_post_live_date(uuid, date) to authenticated;

-- A Feed tile reads an entered date as one set by hand (phase185).
create or replace function post_live_sources(p_creative_ids uuid[])
returns table (creative_id uuid, source text)
language sql stable security definer set search_path = public, extensions as $$
  select d.creative_id, case when d.source = 'entered' then 'manual' else d.source end
  from post_live_dates d
  where d.creative_id = any(p_creative_ids)
    and d.creative_id in (select my_visible_creative_ids());
$$;
revoke execute on function post_live_sources(uuid[]) from public, anon;
grant execute on function post_live_sources(uuid[]) to authenticated;

-- Paid Campaign's columns (decided directly, 11 Dec 2026), Frank's default
-- for every workspace: Live Date and Language first, then its own fields,
-- the post's, and Team; Time, Slides, Thumbnail Text and Alt Text taken
-- out. Names as they were. (Its copy columns change with the copy
-- variants, after.) Each workspace's Paid Campaign is set to it too; only
-- new projects read a type's columns.
create or replace function paid_campaign_columns()
returns jsonb
language sql immutable as $$
  select '{"order":["liveDate","language","new:product","creative","new:principles","new:tg","new:objective","new:funnel","type","status","artwork","concept","notes","voiceover","imageOnText","new:headline","postCopy","approach","internalFeedback","clientFeedback","lead"],"labels":{"creative":"Ad Name","postCopy":"Ad Copy"},"removed":["time","slides","thumbnailText","altText"],"added":{"new:product":{"label":"Product","type":"text","options":null},"new:principles":{"label":"Principles","type":"dropdown","options":[{"value":"reciprocity","label":"Reciprocity"},{"value":"commitment_and_consistency","label":"Commitment and Consistency"},{"value":"social_proof","label":"Social Proof"},{"value":"authority","label":"Authority"},{"value":"liking","label":"Liking"},{"value":"scarcity","label":"Scarcity"},{"value":"unity","label":"Unity"},{"value":"loss_aversion","label":"Loss Aversion"},{"value":"anchoring","label":"Anchoring"},{"value":"framing","label":"Framing"},{"value":"curiosity_gap","label":"Curiosity Gap"},{"value":"urgency","label":"Urgency"},{"value":"specificity","label":"Specificity"},{"value":"endowment_effect","label":"Endowment Effect"},{"value":"decoy_effect","label":"Decoy Effect"},{"value":"zero_price_effect","label":"Zero-Price Effect"},{"value":"contrast","label":"Contrast"},{"value":"storytelling","label":"Storytelling"},{"value":"halo_effect","label":"Halo Effect"}]},"new:tg":{"label":"TG","type":"long_text","options":null},"new:objective":{"label":"Objective","type":"dropdown","options":[{"value":"sales","label":"Sales"},{"value":"awareness","label":"Awareness"},{"value":"retargeting","label":"Retargeting"},{"value":"engagement","label":"Engagement"}]},"new:funnel":{"label":"Funnel","type":"dropdown","options":[{"value":"top","label":"Top"},{"value":"middle","label":"Middle"},{"value":"bottom","label":"Bottom"}]},"new:headline":{"label":"Headline","type":"text","options":null}}}'::jsonb
$$;

create or replace function seed_agency_project_types(p_agency_id uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  insert into project_types (agency_id, delivery, name, position, columns)
  values
    (p_agency_id, 'scheduled', 'Social Media', 0, null),
    (p_agency_id, 'scheduled', 'Paid Campaign', 1, paid_campaign_columns()),
    (p_agency_id, 'scheduled', 'Launch', 2, null),
    (p_agency_id, 'scheduled', 'Other', 3, null),
    (p_agency_id, 'continuous', 'Amazon', 0, null),
    (p_agency_id, 'continuous', 'Web', 1, null),
    (p_agency_id, 'continuous', 'Email', 2, null),
    (p_agency_id, 'continuous', 'Print and Events', 3, null),
    (p_agency_id, 'continuous', 'Other', 4, null)
  on conflict do nothing
$$;
revoke all on function seed_agency_project_types(uuid) from public, anon, authenticated;

update project_types set columns = paid_campaign_columns()
where delivery = 'scheduled' and name = 'Paid Campaign';
