-- Phase 215 — Deleting your own comment (decided directly, 11 Dec 2026):
-- anyone, client or team, can delete a comment or reply they wrote; Owners
-- and the Primary Owner still delete anyone's (phase97). An author's own
-- delete takes only that comment, its replies staying under "Comment
-- deleted"; an Owner's takes its replies too, as before (the app marks
-- them). A guest on a review link deletes theirs from the browser that
-- posted it, by its edit key (phase75), through delete_shared_comment.

create or replace function comments_delete_owners_only()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if new.deleted_at is distinct from old.deleted_at
     and auth.uid() is not null
     and coalesce(current_setting('frank.guest_comment_delete', true), '') <> 'on'
     and (old.author_id is null or old.author_id <> auth.uid())
     and not is_agency_owner_or_above(old.agency_id) then
    raise exception 'Only its author or an Owner can delete a comment';
  end if;
  return new;
end;
$$;

create or replace function delete_shared_comment(
  p_token text,
  p_passcode text,
  p_comment_id uuid,
  p_edit_key text
)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_link shared_links%rowtype;
  v_comment comments%rowtype;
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

  select * into v_comment from comments where id = p_comment_id and deleted_at is null;
  if not found
     or not coalesce(v_comment.creative_id = any(shared_link_allowed_creative_ids(v_link)), false) then
    return jsonb_build_object('status', 'not_allowed');
  end if;
  if v_comment.guest_edit_key_hash is null or p_edit_key is null
     or encode(digest(p_edit_key, 'sha256'), 'hex') <> v_comment.guest_edit_key_hash then
    return jsonb_build_object('status', 'not_yours');
  end if;
  -- As editing: only while the post is at Client Review (phase150).
  if not shared_link_post_at_review(v_comment.creative_id) then
    return jsonb_build_object('status', 'not_at_review');
  end if;

  perform set_config('frank.guest_comment_delete', 'on', true);
  update comments set deleted_at = now() where id = p_comment_id and deleted_at is null;
  perform set_config('frank.guest_comment_delete', '', true);

  return jsonb_build_object('status', 'ok');
end;
$$;

revoke all on function delete_shared_comment(text, text, uuid, text) from public;
grant execute on function delete_shared_comment(text, text, uuid, text) to anon, authenticated;
