-- Phase 249 — Web projects start with a Link column (direct instruction,
-- 26 Dec 2026): the page's addresses, "Live or Staging" under its name, any
-- number of them (phase248), after Team. And with Final Asset showing,
-- after Creative: every field in the post's window has its column.
--
-- Link is a column of the Web type's own, so an agency can rename, move or
-- remove it like any other. The words under its name are kept with it on
-- the type ("hint" in project_types.columns), as its place in the post
-- window is.
--
-- New workspaces get it, and each workspace's Web still on Frank's default.
-- A Web type an agency has changed is left as it is. Web projects already
-- made get both columns too, Link empty.

-- 1. The workspaces' Web types still on the default, before it changes.
update project_types
set columns = jsonb_set(jsonb_set(columns, '{added}', '{"new:link":{"label":"Link","type":"links","options":null,"hint":"Live or Staging"}}'::jsonb), '{order}', '["publishDate","language","creative","type","artwork","finalAsset","status","lead","new:link","conceptRef","notes","altText"]'::jsonb)
where delivery = 'continuous' and name = 'Web'
  and columns = default_type_columns('continuous', 'Web');

-- 2. Frank's defaults: Web's changed, the rest as phase229 left them.
create or replace function default_type_columns(p_delivery text, p_name text)
returns jsonb
language sql immutable as $$
  select case
    when p_delivery = 'continuous' and p_name = 'Web' then
      '{"order":["publishDate","language","creative","type","artwork","finalAsset","status","lead","new:link","conceptRef","notes","altText"],"labels":{"publishDate":"Go-Live Date"},"added":{"new:link":{"label":"Link","type":"links","options":null,"hint":"Live or Staging"}},"removed":["copy","approach","imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Email' then
      '{"order":["publishDate","language","creative","type","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Send Date","creative":"Email"},"added":{},"removed":["copy","approach","imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Amazon' then
      '{"order":["publishDate","language","creative","type","copy","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"copy":"Listing Copy"},"added":{},"removed":["thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Amazon","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Print and Events' then
      '{"order":["publishDate","language","creative","type","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Print or Event Date"},"added":{},"removed":["copy","thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
  end
$$;

-- 3. Web projects already made, where the workspace's Web type has Link and
--    the project has no Link of its own. One never arranged takes Frank's
--    order, as it already shows, to place the two.
do $$
declare
  p record;
  v_id uuid;
  v_order text[];
  v_at int;
begin
  for p in
    select pr.id, pr.default_column_order
    from projects pr
    join project_types t on t.agency_id = pr.agency_id and t.delivery = pr.delivery and t.name = pr.type
    where pr.delivery = 'continuous' and pr.type = 'Web'
      and t.columns -> 'added' ? 'new:link'
      and not exists (select 1 from custom_columns c where c.project_id = pr.id and lower(btrim(c.label)) = 'link')
  loop
    insert into custom_columns (project_id, key, label, type, position)
    values (p.id, custom_column_key('Link'), 'Link', 'links',
            coalesce((select max(position) + 1 from custom_columns where project_id = p.id), 0))
    returning id into v_id;
    v_order := coalesce(p.default_column_order, array[
      'publishDate','language','creative','type','copy','imageOnText','thumbnailText','artwork','status','lead',
      'conceptRef','slides','voiceover','notes','altText','approach','principles']);
    v_at := coalesce(array_position(v_order, 'lead'), cardinality(v_order));
    v_order := v_order[1:v_at] || ('cx:' || v_id) || v_order[v_at + 1:];
    if not ('finalAsset' = any (v_order)) then
      v_at := coalesce(array_position(v_order, 'artwork'), cardinality(v_order));
      v_order := v_order[1:v_at] || 'finalAsset'::text || v_order[v_at + 1:];
    end if;
    update projects set default_column_order = v_order where id = p.id;
  end loop;
end $$;
