-- Phase 235 — Stories and Pins by what they're made of.
--
-- Decided directly (23 Dec 2026): Instagram Story and Facebook Story give
-- way to Static Story, Video Story, Series - Static and Series -
-- Video/Static under each platform, and Pinterest Pin to seven kinds of
-- Pin (lib/formats.ts). Safe before the code that offers them; the posts
-- already in Frank move in phase236, once that code is out.

-- The new Stories are off a review link's grid, as Stories are (phase164).
-- Matches STORY_FORMAT_IDS in lib/formats.ts.
CREATE OR REPLACE FUNCTION public.get_shared_review_feed(p_token text, p_passcode text DEFAULT NULL::text)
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
    'reel', 'ig_reel' = any(case when cardinality(cr.formats) > 0 then cr.formats else array[cr.format] end)
  ) order by coalesce(cr.scheduled_at, coalesce(cr.publish_on, cr.due_on)::timestamptz) desc nulls first, cr.position), '[]'::jsonb)
  into v_feed
  from creatives cr
  where cr.project_id = v_link.project_id and cr.archived_at is null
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

-- Each agency's Format Directions for the old format start the new ones
-- off, so Frank writes to the same rules; edited apart from then on.
insert into format_directions (agency_id, format_id, direction_text, caption_chars, sentences_min, sentences_max, artwork_lines, words_per_line, caps_rule)
select d.agency_id, n.new_id, d.direction_text, d.caption_chars, d.sentences_min, d.sentences_max, d.artwork_lines, d.words_per_line, d.caps_rule
from format_directions d
join (values
  ('ig_story', 'ig_story_static'), ('ig_story', 'ig_story_video'), ('ig_story', 'ig_series_static'), ('ig_story', 'ig_series_mixed'),
  ('fb_story', 'fb_story_static'), ('fb_story', 'fb_story_video'), ('fb_story', 'fb_series_static'), ('fb_story', 'fb_series_mixed'),
  ('pin', 'pin_abstract_static'), ('pin', 'pin_model_static'), ('pin', 'pin_product_static'), ('pin', 'pin_model_video'),
  ('pin', 'pin_product_video'), ('pin', 'pin_mix_video'), ('pin', 'pin_mix_static')
) as n(old_id, new_id) on n.old_id = d.format_id
on conflict (agency_id, format_id) do nothing;
