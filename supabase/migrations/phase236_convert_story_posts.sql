-- Phase 236 — existing Story posts to the new Story formats, where clear.
--
-- Run only once the code with those formats is out: the code before it
-- reads them as an unknown format with no count.
--
-- Decided directly (23 Dec 2026): a post on Instagram Story or Facebook
-- Story moves by its latest artwork: one still, Static Story; one video,
-- Video Story; several stills, Series - Static; several with a video,
-- Series - Video/Static. One with no artwork, or with a different number
-- uploaded than its count, stays on the old format until someone picks.
-- Its other formats, and their order, stay.

-- Not an edit anyone made: Last Activity stays (frank.quiet_status, as
-- phase165), and nothing goes on the post's Activity.
select set_config('frank.quiet_status', 'on', true);
alter table creatives disable trigger creatives_log_activity;

with latest as (
  select distinct on (creative_id) creative_id, id, asset_id
  from creative_versions order by creative_id, version_no desc
), art as (
  select l.creative_id, count(*) as n,
    bool_or(a.mime_type like 'video/%') as has_video,
    bool_and(a.mime_type like 'video/%' or a.mime_type like 'image/%') as known
  from latest l
  join lateral (
    select s.asset_id from creative_version_slides s where s.creative_version_id = l.id
    union all
    select l.asset_id where l.asset_id is not null
      and not exists (select 1 from creative_version_slides s where s.creative_version_id = l.id)
  ) x on true
  join assets a on a.id = x.asset_id
  group by l.creative_id
), becomes as (
  select c.id, case
      when art.n = 1 and art.has_video then 'story_video'
      when art.n = 1 then 'story_static'
      when art.has_video then 'series_mixed'
      else 'series_static' end as kind
  from creatives c join art on art.creative_id = c.id
  where art.known and art.n = coalesce(c.slide_count, 1)
)
update creatives c
set formats = (
    select array_agg(case when f in ('ig_story', 'fb_story') then left(f, 3) || b.kind else f end order by i)
    from unnest(case when cardinality(c.formats) > 0 then c.formats else array[c.format] end) with ordinality u(f, i)
  ),
  sizes = case when c.sizes ?| array['ig_story', 'fb_story'] then (
    select jsonb_object_agg(case when k in ('ig_story', 'fb_story') then left(k, 3) || b.kind else k end, v)
    from jsonb_each(c.sizes) e(k, v)
  ) else c.sizes end
from becomes b
where b.id = c.id
  and (case when cardinality(c.formats) > 0 then c.formats else array[c.format] end) && array['ig_story', 'fb_story'];

alter table creatives enable trigger creatives_log_activity;
select set_config('frank.quiet_status', '', true);
