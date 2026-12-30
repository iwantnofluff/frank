-- Phase 259 — Social formats in Projects (direct instruction, 30 Dec 2026):
-- Amazon and Print and Events offer the organic social formats too, as a
-- launch or an event has posts of its own. Other already offers every
-- format its kind has; Web and Email keep to theirs.
--
-- Data alone: each workspace's two types, whatever else was changed on
-- them, and Frank's defaults for a new workspace.

update project_types
set columns = jsonb_set(
  columns, '{formatCategories}',
  (select jsonb_agg(c order by (c = 'General')) from (
     select jsonb_array_elements_text(columns -> 'formatCategories') c
     union all select 'Social — organic'
   ) t)
)
where delivery = 'continuous' and name in ('Amazon', 'Print and Events')
  and jsonb_typeof(columns -> 'formatCategories') = 'array'
  and not (columns -> 'formatCategories') ? 'Social — organic';

create or replace function default_type_columns(p_delivery text, p_name text)
returns jsonb
language sql immutable as $$
  select case
    when p_delivery = 'continuous' and p_name = 'Web' then
      '{"order":["publishDate","language","creative","type","artwork","new:link","status","lead","finalAsset"],"labels":{"publishDate":"Go-Live Date"},"added":{"new:link":{"label":"Link","type":"links","options":null,"hint":"Live or Staging"}},"removed":["conceptRef","notes","altText","copy","approach","imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Email' then
      '{"order":["publishDate","language","creative","type","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Send Date","creative":"Email"},"added":{},"removed":["copy","approach","imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Amazon' then
      '{"order":["publishDate","language","creative","type","copy","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"copy":"Listing Copy"},"added":{},"removed":["thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Amazon","Social — organic","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Print and Events' then
      '{"order":["publishDate","language","creative","type","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Print or Event Date"},"added":{},"removed":["copy","thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Web and print","Social — organic","General"],"workflow":"review"}'::jsonb
  end
$$;
