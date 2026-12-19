-- Phase 227 — each Project type starts with the columns its work needs
-- (decided directly, 19 Dec 2026).
--
-- Reported directly: a new Web project offered Caption/Copy, VO and
-- Thumbnail Text, as every type but Paid Campaign started with all of
-- Frank's columns. Now Web, Email, Amazon and Print and Events each have
-- their own default columns, names and formats; Other (both kinds),
-- Social Media and Launch keep every column, as before.
--
-- - Web: Copy (the landing page's headline, body and CTA), Alt Text and
--   WIIFM; no Text on Image, Thumbnail Text, VO, Slides or Principles.
--   Planned Date reads Go-Live Date. Web and print formats.
-- - Email: Copy (subject, preview, body) and WIIFM; the post reads Email,
--   Planned Date Send Date. Email and messaging formats.
-- - Amazon: Listing Copy (title, bullets, description), Text on Image and
--   Slides, for infographics and image sets. Amazon formats.
-- - Print and Events: Text on Image (the words are on the artwork) and
--   Slides, no Copy. Planned Date reads Print or Event Date. Web and print
--   formats.
-- Each keeps General (Other Creative) among its formats.
--
-- New workspaces get them (seed_agency_project_types), and so does every
-- workspace's type still on Frank's default (columns null). A type an
-- agency has set itself is left alone, and projects already made keep
-- their columns: only a new project reads its type's.

create or replace function default_type_columns(p_delivery text, p_name text)
returns jsonb
language sql immutable as $$
  select case
    when p_delivery = 'continuous' and p_name = 'Web' then
      '{"order":["publishDate","language","creative","type","copy","artwork","status","lead","conceptRef","notes","altText","approach"],"labels":{"publishDate":"Go-Live Date","copy":"Copy"},"added":{},"removed":["imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Email' then
      '{"order":["publishDate","language","creative","type","copy","artwork","status","lead","conceptRef","notes","approach"],"labels":{"publishDate":"Send Date","creative":"Email","copy":"Copy"},"added":{},"removed":["imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Amazon' then
      '{"order":["publishDate","language","creative","type","copy","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"copy":"Listing Copy"},"added":{},"removed":["thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Amazon","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Print and Events' then
      '{"order":["publishDate","language","creative","type","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Print or Event Date"},"added":{},"removed":["copy","thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Web and print","General"]}'::jsonb
  end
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
    (p_agency_id, 'continuous', 'Amazon', 0, default_type_columns('continuous', 'Amazon')),
    (p_agency_id, 'continuous', 'Web', 1, default_type_columns('continuous', 'Web')),
    (p_agency_id, 'continuous', 'Email', 2, default_type_columns('continuous', 'Email')),
    (p_agency_id, 'continuous', 'Print and Events', 3, default_type_columns('continuous', 'Print and Events')),
    (p_agency_id, 'continuous', 'Other', 4, null)
  on conflict do nothing
$$;
revoke all on function seed_agency_project_types(uuid) from public, anon, authenticated;

-- Every workspace's type still on Frank's default.
update project_types
set columns = default_type_columns(delivery::text, name)
where columns is null
  and delivery = 'continuous'
  and name in ('Web', 'Email', 'Amazon', 'Print and Events');
