-- Phase 229 — Web and Email start without Copy or WIIFM Direction
-- (decided directly, 19 Dec 2026).
--
-- A Review project's page or email arrives with its words in it, and
-- feedback goes on the work itself; Copy and WIIFM Direction were columns
-- to fill twice. They're taken out of Web's and Email's defaults (an
-- agency writing copy first adds them back in Column Management), and the
-- post window folds Copy away for a Review type, as Concept and Design.
--
-- New workspaces get it, and each workspace's Web or Email still exactly
-- as phase228 left it. A type an agency has changed is left as it is, and
-- projects already made keep their columns.

create or replace function default_type_columns(p_delivery text, p_name text)
returns jsonb
language sql immutable as $$
  select case
    when p_delivery = 'continuous' and p_name = 'Web' then
      '{"order":["publishDate","language","creative","type","artwork","status","lead","conceptRef","notes","altText"],"labels":{"publishDate":"Go-Live Date"},"added":{},"removed":["copy","approach","imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Email' then
      '{"order":["publishDate","language","creative","type","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Send Date","creative":"Email"},"added":{},"removed":["copy","approach","imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Amazon' then
      '{"order":["publishDate","language","creative","type","copy","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"copy":"Listing Copy"},"added":{},"removed":["thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Amazon","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Print and Events' then
      '{"order":["publishDate","language","creative","type","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Print or Event Date"},"added":{},"removed":["copy","thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
  end
$$;

-- Each workspace's Web and Email still as phase228 left them.
update project_types
set columns = default_type_columns(delivery::text, name)
where delivery = 'continuous'
  and (
    (name = 'Web' and columns = '{"order":["publishDate","language","creative","type","copy","artwork","status","lead","conceptRef","notes","altText","approach"],"labels":{"publishDate":"Go-Live Date","copy":"Copy"},"added":{},"removed":["imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb)
    or (name = 'Email' and columns = '{"order":["publishDate","language","creative","type","copy","artwork","status","lead","conceptRef","notes","approach"],"labels":{"publishDate":"Send Date","creative":"Email","copy":"Copy"},"added":{},"removed":["imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"],"workflow":"review"}'::jsonb)
  );
