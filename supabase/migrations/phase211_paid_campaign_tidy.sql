-- Phase 211 — Paid Campaign, tidied (decided directly, 11 Dec 2026).
--
-- 1. Its default: Principles as Multiple Choice (phase210), TG one line,
--    and its posts offered ad formats alone (formatCategories, read by the
--    post's Format). Every workspace's Paid Campaign still as phase209 set
--    it takes it.
-- 2. Every Paid Campaign project made before: its Principles becomes
--    Multiple Choice, a value kept as the first ticked; its TG one line.
-- 3. Its own Headline field, from before the variants (phase209): each
--    post's text moves into its latest copy's first empty headline, A to E
--    (a copy version made if it has none), then the field goes, unless a
--    post's had no room. Ad Copy is hidden in its table, Caption A–C and
--    Headline A–E having taken its place.

update project_types set columns = '{"order":["liveDate","language","new:product","creative","new:principles","new:tg","new:objective","new:funnel","type","status","artwork","concept","notes","voiceover","imageOnText","captionA","captionB","captionC","headlineA","headlineB","headlineC","headlineD","headlineE","approach","internalFeedback","clientFeedback","lead"],"labels":{"creative":"Ad Name"},"removed":["time","slides","thumbnailText","altText","postCopy"],"added":{"new:product":{"label":"Product","type":"text","options":null},"new:principles":{"label":"Principles","type":"multi_select","options":[{"value":"reciprocity","label":"Reciprocity"},{"value":"commitment_and_consistency","label":"Commitment and Consistency"},{"value":"social_proof","label":"Social Proof"},{"value":"authority","label":"Authority"},{"value":"liking","label":"Liking"},{"value":"scarcity","label":"Scarcity"},{"value":"unity","label":"Unity"},{"value":"loss_aversion","label":"Loss Aversion"},{"value":"anchoring","label":"Anchoring"},{"value":"framing","label":"Framing"},{"value":"curiosity_gap","label":"Curiosity Gap"},{"value":"urgency","label":"Urgency"},{"value":"specificity","label":"Specificity"},{"value":"endowment_effect","label":"Endowment Effect"},{"value":"decoy_effect","label":"Decoy Effect"},{"value":"zero_price_effect","label":"Zero-Price Effect"},{"value":"contrast","label":"Contrast"},{"value":"storytelling","label":"Storytelling"},{"value":"halo_effect","label":"Halo Effect"}]},"new:tg":{"label":"TG","type":"text","options":null},"new:objective":{"label":"Objective","type":"dropdown","options":[{"value":"sales","label":"Sales"},{"value":"awareness","label":"Awareness"},{"value":"retargeting","label":"Retargeting"},{"value":"engagement","label":"Engagement"}]},"new:funnel":{"label":"Funnel","type":"dropdown","options":[{"value":"top","label":"Top"},{"value":"middle","label":"Middle"},{"value":"bottom","label":"Bottom"}]}},"formatCategories":["Performance marketing"]}'::jsonb
where delivery = 'scheduled' and name = 'Paid Campaign' and columns = paid_campaign_columns();

create or replace function paid_campaign_columns()
returns jsonb
language sql immutable as $$
  select '{"order":["liveDate","language","new:product","creative","new:principles","new:tg","new:objective","new:funnel","type","status","artwork","concept","notes","voiceover","imageOnText","captionA","captionB","captionC","headlineA","headlineB","headlineC","headlineD","headlineE","approach","internalFeedback","clientFeedback","lead"],"labels":{"creative":"Ad Name"},"removed":["time","slides","thumbnailText","altText","postCopy"],"added":{"new:product":{"label":"Product","type":"text","options":null},"new:principles":{"label":"Principles","type":"multi_select","options":[{"value":"reciprocity","label":"Reciprocity"},{"value":"commitment_and_consistency","label":"Commitment and Consistency"},{"value":"social_proof","label":"Social Proof"},{"value":"authority","label":"Authority"},{"value":"liking","label":"Liking"},{"value":"scarcity","label":"Scarcity"},{"value":"unity","label":"Unity"},{"value":"loss_aversion","label":"Loss Aversion"},{"value":"anchoring","label":"Anchoring"},{"value":"framing","label":"Framing"},{"value":"curiosity_gap","label":"Curiosity Gap"},{"value":"urgency","label":"Urgency"},{"value":"specificity","label":"Specificity"},{"value":"endowment_effect","label":"Endowment Effect"},{"value":"decoy_effect","label":"Decoy Effect"},{"value":"zero_price_effect","label":"Zero-Price Effect"},{"value":"contrast","label":"Contrast"},{"value":"storytelling","label":"Storytelling"},{"value":"halo_effect","label":"Halo Effect"}]},"new:tg":{"label":"TG","type":"text","options":null},"new:objective":{"label":"Objective","type":"dropdown","options":[{"value":"sales","label":"Sales"},{"value":"awareness","label":"Awareness"},{"value":"retargeting","label":"Retargeting"},{"value":"engagement","label":"Engagement"}]},"new:funnel":{"label":"Funnel","type":"dropdown","options":[{"value":"top","label":"Top"},{"value":"middle","label":"Middle"},{"value":"bottom","label":"Bottom"}]}},"formatCategories":["Performance marketing"]}'::jsonb
$$;

-- 2.
with paid as (select id from projects where type = 'Paid Campaign' and delivery = 'scheduled'),
principles as (
  update custom_columns set type = 'multi_select'
  where project_id in (select id from paid) and label = 'Principles' and type = 'dropdown'
  returning project_id, key
)
update creatives c
set cx = jsonb_set(c.cx, array[p.key], jsonb_build_array(c.cx -> p.key))
from principles p
where c.project_id = p.project_id and jsonb_typeof(c.cx -> p.key) = 'string';

update custom_columns set type = 'text'
where project_id in (select id from projects where type = 'Paid Campaign' and delivery = 'scheduled')
  and label = 'TG' and type = 'long_text';

-- 3.
do $$
declare
  col record;
  post record;
  v record;
  k text;
  placed boolean;
  stuck boolean;
begin
  for col in
    select cc.id, cc.project_id, cc.key from custom_columns cc
    join projects p on p.id = cc.project_id
    where p.type = 'Paid Campaign' and p.delivery = 'scheduled' and cc.label = 'Headline' and cc.type = 'text'
  loop
    stuck := false;
    for post in
      select id, created_by, btrim(cx ->> col.key) as text from creatives
      where project_id = col.project_id and coalesce(btrim(cx ->> col.key), '') <> ''
    loop
      select id, fields into v from copy_versions where creative_id = post.id order by version_no desc limit 1;
      placed := false;
      if v.id is null then
        insert into copy_versions (creative_id, version_no, fields, source, created_by)
        values (post.id, 1, jsonb_build_object('headline', post.text), 'in_app_edit', post.created_by);
        placed := true;
      else
        foreach k in array array['headline', 'headline_b', 'headline_c', 'headline_d', 'headline_e'] loop
          if coalesce(btrim(v.fields ->> k), '') = post.text then
            placed := true;
            exit;
          elsif coalesce(btrim(v.fields ->> k), '') = '' then
            update copy_versions set fields = jsonb_set(coalesce(fields, '{}'::jsonb), array[k], to_jsonb(post.text)) where id = v.id;
            placed := true;
            exit;
          end if;
        end loop;
      end if;
      if placed then
        update creatives set cx = cx - col.key where id = post.id;
      else
        stuck := true;
      end if;
    end loop;
    if not stuck then
      update creatives set cx = cx - col.key where project_id = col.project_id and cx ? col.key;
      update projects set
        default_column_order = array_remove(default_column_order, 'cx:' || col.id),
        default_hidden_columns = array_remove(default_hidden_columns, 'cx:' || col.id)
      where id = col.project_id;
      delete from custom_columns where id = col.id;
    end if;
  end loop;
end $$;

update projects set default_hidden_columns = array_append(default_hidden_columns, 'postCopy')
where type = 'Paid Campaign' and delivery = 'scheduled' and not ('postCopy' = any(default_hidden_columns));
