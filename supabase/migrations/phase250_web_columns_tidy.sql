-- Phase 250 — Web's columns, tidied (direct instruction, 26 Dec 2026):
-- Link after Creative and Final Asset after Team, the two swapped; Concept,
-- Notes for Designer and Alt Text hidden to begin with. Alt Text belongs to
-- the images in the site itself, and no web format takes it.
--
-- For Frank's default, each workspace's Web type still on it, and Web
-- projects already made. All three can be ticked again in a table's
-- Columns, and what's written in them stays.

update project_types
set columns = columns || '{"order":["publishDate","language","creative","type","artwork","new:link","status","lead","finalAsset"],"removed":["conceptRef","notes","altText","copy","approach","imageOnText","thumbnailText","slides","voiceover","principles"]}'::jsonb
where delivery = 'continuous' and name = 'Web'
  and columns = default_type_columns('continuous', 'Web');

create or replace function default_type_columns(p_delivery text, p_name text)
returns jsonb
language sql immutable as $$
  select case
    when p_delivery = 'continuous' and p_name = 'Web' then
      '{"order":["publishDate","language","creative","type","artwork","new:link","status","lead","finalAsset"],"labels":{"publishDate":"Go-Live Date"},"added":{"new:link":{"label":"Link","type":"links","options":null,"hint":"Live or Staging"}},"removed":["conceptRef","notes","altText","copy","approach","imageOnText","thumbnailText","slides","voiceover","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Email' then
      '{"order":["publishDate","language","creative","type","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Send Date","creative":"Email"},"added":{},"removed":["copy","approach","imageOnText","thumbnailText","slides","voiceover","altText","principles"],"formatCategories":["Email and messaging","General"],"workflow":"review"}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Amazon' then
      '{"order":["publishDate","language","creative","type","copy","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"copy":"Listing Copy"},"added":{},"removed":["thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Amazon","General"]}'::jsonb
    when p_delivery = 'continuous' and p_name = 'Print and Events' then
      '{"order":["publishDate","language","creative","type","imageOnText","slides","artwork","status","lead","conceptRef","notes"],"labels":{"publishDate":"Print or Event Date"},"added":{},"removed":["copy","thumbnailText","voiceover","altText","approach","principles"],"formatCategories":["Web and print","General"],"workflow":"review"}'::jsonb
  end
$$;

-- Web projects: the two swapped where they're still as phase249 put them,
-- and the three hidden.
do $$
declare
  p record;
  v_link text;
  v_order text[];
  a int;
  b int;
begin
  for p in
    select pr.id, pr.default_column_order, pr.default_hidden_columns
    from projects pr
    where pr.delivery = 'continuous' and pr.type = 'Web'
  loop
    v_order := p.default_column_order;
    select 'cx:' || c.id into v_link from custom_columns c where c.project_id = p.id and c.label = 'Link' and c.type = 'links' limit 1;
    a := array_position(v_order, 'finalAsset');
    b := array_position(v_order, v_link);
    if v_order[a - 1] = 'artwork' and v_order[b - 1] = 'lead' then
      v_order[a] := v_link;
      v_order[b] := 'finalAsset';
    end if;
    update projects
    set default_column_order = v_order,
        default_hidden_columns = array(select distinct k from unnest(p.default_hidden_columns || array['conceptRef', 'notes', 'altText']) k order by k)
    where id = p.id;
  end loop;
end $$;
