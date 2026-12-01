-- Phase 184 — pins and areas on the review link (decided directly, 1 Dec
-- 2026: for the team and the client's people both).
--
-- Until now a guest's comment on a review link was on the post as a whole,
-- or at a moment in a video (phase34/35). submit_shared_comment now takes a
-- pin or an area as well (p_mark, a tenth argument; the nine-argument call
-- still works through the default), with the same checks it already makes
-- on the link, the person and the post.
--
-- The mark is checked here rather than trusted: a pin or area, inside the
-- artwork, an area at least as big as the page allows drawing. It sits on
-- the post's latest version (the one the link shows) and its slide, and is
-- numbered after every pin and area already on that version (deleted ones
-- aside), Private ones included, as the post's page numbers them for the team.

drop function if exists submit_shared_comment(text, text, uuid, text, text, text, numeric, integer, text);

create or replace function submit_shared_comment(
  p_token text,
  p_passcode text,
  p_creative_id uuid,
  p_body text,
  p_guest_name text,
  p_guest_email text,
  p_at_seconds numeric default null,
  p_slide integer default null,
  p_edit_key text default null,
  p_mark jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_link shared_links%rowtype;
  v_comment_id uuid;
  v_name text;
  v_version_id uuid;
  v_type text;
  v_x numeric;
  v_y numeric;
  v_w numeric;
  v_h numeric;
  v_anchor jsonb;
begin
  select * into v_link from shared_links
  where token = p_token and revoked_at is null
    and (expires_at is null or expires_at > now());
  if not found then
    return jsonb_build_object('status', 'not_found');
  end if;

  if v_link.requires_passcode
     and (p_passcode is null or crypt(p_passcode, v_link.passcode_hash) <> v_link.passcode_hash) then
    return jsonb_build_object('status', 'passcode_required');
  end if;
  if p_guest_name is null or trim(p_guest_name) = '' then
    return jsonb_build_object('status', 'name_required');
  end if;
  -- Only the client's own people (phase77).
  v_name := shared_link_contact_name(v_link, p_guest_email);
  if v_name is null then
    return jsonb_build_object('status', 'not_on_client');
  end if;
  if p_body is null or trim(p_body) = '' then
    return jsonb_build_object('status', 'body_required');
  end if;
  if not coalesce(p_creative_id = any(shared_link_allowed_creative_ids(v_link)), false) then
    return jsonb_build_object('status', 'not_allowed');
  end if;
  if not shared_link_post_at_review(p_creative_id) then
    return jsonb_build_object('status', 'not_at_review');
  end if;
  if p_at_seconds is not null and (p_at_seconds < 0 or p_at_seconds > 86400) then
    return jsonb_build_object('status', 'bad_time');
  end if;

  if p_slide is not null and (p_slide < 1 or p_slide > 20) then
    return jsonb_build_object('status', 'bad_slide');
  end if;

  -- A pin or an area, inside the artwork.
  if p_mark is not null then
    if jsonb_typeof(p_mark) <> 'object' then
      return jsonb_build_object('status', 'bad_mark');
    end if;
    v_type := p_mark ->> 'type';
    begin
      v_x := (p_mark ->> 'x')::numeric;
      v_y := (p_mark ->> 'y')::numeric;
      v_w := (p_mark ->> 'w')::numeric;
      v_h := (p_mark ->> 'h')::numeric;
    exception when others then
      return jsonb_build_object('status', 'bad_mark');
    end;
    if v_type not in ('pin', 'region') or v_x is null or v_y is null
       or v_x < 0 or v_x > 1 or v_y < 0 or v_y > 1 then
      return jsonb_build_object('status', 'bad_mark');
    end if;
    if v_type = 'region' and (v_w is null or v_h is null or v_w < 0.02 or v_h < 0.02
       or v_x + v_w > 1.0001 or v_y + v_h > 1.0001) then
      return jsonb_build_object('status', 'bad_mark');
    end if;
  end if;

  if p_at_seconds is not null or p_mark is not null then
    select id into v_version_id from creative_versions
    where creative_id = p_creative_id order by version_no desc limit 1;
  end if;
  if p_mark is not null and v_version_id is null then
    return jsonb_build_object('status', 'no_artwork');
  end if;

  if p_mark is not null then
    v_anchor := jsonb_build_object(
      'type', v_type,
      'x', round(v_x, 4),
      'y', round(v_y, 4),
      'n', (select count(*) + 1 from comments
            where creative_version_id = v_version_id and deleted_at is null
              and anchor ->> 'type' in ('pin', 'region'))
    );
    if v_type = 'region' then
      v_anchor := v_anchor || jsonb_build_object('w', round(v_w, 4), 'h', round(v_h, 4));
    end if;
    if p_slide is not null then
      v_anchor := v_anchor || jsonb_build_object('slide', p_slide);
    end if;
    if p_at_seconds is not null then
      v_anchor := v_anchor || jsonb_build_object('t', round(p_at_seconds, 2));
    end if;
  elsif p_at_seconds is not null then
    v_anchor := case when p_slide is null then jsonb_build_object('type', 'time', 't', round(p_at_seconds, 2))
                     else jsonb_build_object('type', 'time', 't', round(p_at_seconds, 2), 'slide', p_slide) end;
  end if;

  insert into comments (creative_id, body, guest_name, guest_email, visibility, creative_version_id, anchor, guest_edit_key_hash)
  values (
    p_creative_id, trim(p_body), v_name, lower(btrim(p_guest_email)), 'public',
    v_version_id,
    v_anchor,
    case when length(p_edit_key) >= 32 then encode(digest(p_edit_key, 'sha256'), 'hex') end
  )
  returning id into v_comment_id;

  return jsonb_build_object('status', 'ok', 'comment_id', v_comment_id);
end;
$$;

grant execute on function submit_shared_comment(text, text, uuid, text, text, text, numeric, integer, text, jsonb) to anon, authenticated;
