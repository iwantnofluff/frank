-- Phase 219 — a low-res copy kept when a post's artwork is removed
-- (decided directly, 13 Dec 2026).
--
-- Removing a post's artwork (phase60: 7 days, or the client's own days,
-- after it went live) took every file. Now each image that has its 400px
-- copy (`${storage_key}.thumb`, made at upload since 2 Nov 2026) keeps that
-- copy, its asset row and its place in its version and carousel: only the
-- original and its 1080px copy go, and the asset is marked
-- original_removed_at. The app shows the 400px copy wherever the picture
-- showed, with "Original removed" beside it. Videos (no small copy), GIFs
-- and SVGs (none made), anything uploaded before the copies, and any file
-- something outside this post also uses, go as before.
--
-- strip_creative_artwork still returns the storage paths for the route to
-- delete: a fully freed asset's key as before (the route removes it and
-- every copy), and a kept one's as 'original:<key>' (the route removes only
-- the original and its 1080px copy). creative_has_artwork no longer counts
-- a kept copy, so a post isn't picked up for removal again.

alter table assets add column if not exists original_removed_at timestamptz;

create or replace function strip_creative_artwork(p_creative_id uuid)
returns text[]
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_assets uuid[];
  v_keep uuid[];
  v_keys text[];
  v_kept text[];
begin
  -- Everything this post shows whose original is still there.
  select array_agg(distinct x.a) into v_assets from (
    select cv.asset_id as a from creative_versions cv
    where cv.creative_id = p_creative_id and cv.asset_id is not null
    union
    select s.asset_id from creative_version_slides s
    join creative_versions cv on cv.id = s.creative_version_id
    where cv.creative_id = p_creative_id
    union
    select t.asset_id from thumbnail_versions t
    where t.creative_id = p_creative_id and t.asset_id is not null
  ) x
  join assets a on a.id = x.a
  where a.original_removed_at is null;

  -- Kept at 400px: an image with its small copy in storage that nothing
  -- outside this post uses.
  select array_agg(a.id) into v_keep
  from assets a
  where a.id = any(coalesce(v_assets, '{}'))
    and a.mime_type like 'image/%'
    and exists (select 1 from storage.objects o where o.bucket_id = 'assets' and o.name = a.storage_key || '.thumb')
    and not exists (select 1 from creative_versions cv where cv.asset_id = a.id and cv.creative_id <> p_creative_id)
    and not exists (
      select 1 from creative_version_slides s join creative_versions cv on cv.id = s.creative_version_id
      where s.asset_id = a.id and cv.creative_id <> p_creative_id
    )
    and not exists (select 1 from thumbnail_versions t where t.asset_id = a.id and t.creative_id <> p_creative_id)
    and not exists (select 1 from knowledge_entries k where k.asset_id = a.id)
    and not exists (select 1 from agency_knowledge_entries k where k.asset_id = a.id)
    and not exists (select 1 from clients cl where cl.logo_asset_id = a.id)
    and not exists (select 1 from users u where u.avatar_asset_id = a.id)
    and not exists (select 1 from agency_settings st where st.logo_asset_id = a.id);
  v_keep := coalesce(v_keep, '{}');

  -- The rest leave the post, as before.
  delete from creative_version_slides s using creative_versions cv
  where cv.id = s.creative_version_id and cv.creative_id = p_creative_id
    and s.asset_id = any(coalesce(v_assets, '{}')) and not (s.asset_id = any(v_keep));
  update creative_versions set asset_id = null
  where creative_id = p_creative_id
    and asset_id = any(coalesce(v_assets, '{}')) and not (asset_id = any(v_keep));
  update thumbnail_versions set asset_id = null
  where creative_id = p_creative_id
    and asset_id = any(coalesce(v_assets, '{}')) and not (asset_id = any(v_keep));
  update creatives set artwork_removed_at = now() where id = p_creative_id;

  with kept as (
    update assets set original_removed_at = now()
    where id = any(v_keep)
    returning storage_key
  )
  select coalesce(array_agg('original:' || storage_key), '{}') into v_kept from kept;

  with freed as (
    delete from assets a
    where a.id = any(coalesce(v_assets, '{}'))
      and not (a.id = any(v_keep))
      and not exists (select 1 from creative_versions cv where cv.asset_id = a.id)
      and not exists (select 1 from creative_version_slides s where s.asset_id = a.id)
      and not exists (select 1 from thumbnail_versions t where t.asset_id = a.id)
      and not exists (select 1 from knowledge_entries k where k.asset_id = a.id)
      and not exists (select 1 from agency_knowledge_entries k where k.asset_id = a.id)
      and not exists (select 1 from clients cl where cl.logo_asset_id = a.id)
      and not exists (select 1 from users u where u.avatar_asset_id = a.id)
      and not exists (select 1 from agency_settings st where st.logo_asset_id = a.id)
    returning a.storage_key
  )
  select coalesce(array_agg(storage_key), '{}') into v_keys from freed;

  -- Nothing left to decide about it.
  delete from notifications where kind = 'artwork_removal' and creative_id = p_creative_id;
  return v_keys || v_kept;
end;
$$;
revoke execute on function strip_creative_artwork(uuid) from public, anon, authenticated;

-- Whether a post still has any artwork to take away: a kept 400px copy
-- isn't.
create or replace function creative_has_artwork(p_creative_id uuid)
returns boolean
language sql stable set search_path = public, extensions as $$
  select exists (
    select 1 from creative_versions cv
    join assets a on a.id = cv.asset_id
    where cv.creative_id = p_creative_id and a.original_removed_at is null
  ) or exists (
    select 1 from creative_version_slides s
    join creative_versions cv on cv.id = s.creative_version_id
    join assets a on a.id = s.asset_id
    where cv.creative_id = p_creative_id and a.original_removed_at is null
  ) or exists (
    select 1 from thumbnail_versions t
    join assets a on a.id = t.asset_id
    where t.creative_id = p_creative_id and a.original_removed_at is null
  );
$$;

notify pgrst, 'reload schema';
