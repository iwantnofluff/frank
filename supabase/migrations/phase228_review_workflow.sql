-- Phase 228 — a Review workflow for Project types (decided directly,
-- 19 Dec 2026).
--
-- A website or an emailer is made elsewhere (Figma, a staging site, an
-- email tool) and brought to Frank for feedback, unlike a social post
-- made here. A Project type's columns can now say "workflow": "review":
-- a new item of such a project starts In Production (stage 2), never in
-- Concept waiting for its concept to be approved. The post window leaves
-- out its Production tab and creative checks, and folds its Concept and
-- Design away (the app, from the same setting).
--
-- Web, Email, and Print and Events are Review: in Frank's defaults for new
-- workspaces, and on each workspace's type still exactly as phase227 set
-- it. A type an agency has changed is left as it is; Owners and Admins
-- pick Create or Review in Column Management. Items already made keep
-- their stage.

-- 1. Frank's defaults, the three as Review.
create or replace function default_type_columns(p_delivery text, p_name text)
returns jsonb
language sql immutable as $$
  select case
    when p_delivery = 'continuous' and p_name = 'Web' then
      '{"order":["publishDate","language","creative","type","copy","artwork","status","lead","conceptRef","notes","altText","approach"],"labels":{"publishDate":"Go-Live Date","copy":"Copy"},"added":{},"removed":["imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Email' then
      '{"order":["publishDate","language","creative","type","copy","artwork","status","lead","conceptRef","notes","approach"],"labels":{"publishDate":"Send Date","creative":"Email","copy":"Copy"},"added":{},"removed":["imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Amazon' then
      '{"order":["publishDate","language","creative","type","copy","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"copy":"Listing Copy"},"added":{},"removed":["thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Amazon","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Print and Events' then
      '{"order":["publishDate","language","creative","type","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Print or Event Date"},"added":{},"removed":["copy","thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
  end
$$;

-- 2. Each workspace's type still as phase227 left it.
update project_types
set columns = columns || '{"workflow":"review"}'::jsonb
where delivery = 'continuous'
  and name in ('Web', 'Email', 'Print and Events')
  and columns = default_type_columns(delivery::text, name) - 'workflow';

-- 3. A new item of a Review type's project starts In Production.
create or replace function creatives_review_start()
returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.stage = 1 and exists (
    select 1
    from projects p
    join project_types t
      on t.agency_id = p.agency_id and t.delivery = p.delivery and lower(btrim(t.name)) = lower(btrim(p.type))
    where p.id = new.project_id
      and t.columns ->> 'workflow' = 'review'
  ) then
    new.stage := 2;
  end if;
  return new;
end;
$$;

drop trigger if exists creatives_review_start on creatives;
create trigger creatives_review_start
  before insert on creatives
  for each row execute function creatives_review_start();
