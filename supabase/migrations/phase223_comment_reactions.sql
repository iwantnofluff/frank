-- Phase 223 — thumbs up and down on comments and replies (direct
-- instruction, 16 Dec 2026): anyone who can see a comment can give it one,
-- up or down, not both (decided directly); pressing the same one again
-- takes it back, the other moves it. Each shows how many, and who on hover.
-- Guests on a review link too (decided directly), as the client's person
-- they picked, as their comments are.
--
-- Who can see a reaction is who can see its comment: read through the
-- comments' own rules, so a Private comment's stay with the team. Written
-- only through the two functions below, which check the person may.

create table if not exists comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id uuid not null references comments(id) on delete cascade,
  -- From the comment (trigger): its post, for following a post's
  -- reactions live, and its workspace.
  creative_id uuid not null references creatives(id) on delete cascade,
  agency_id uuid not null references agencies(id) on delete cascade,
  -- Someone signed in, or a guest on a review link by the client contact
  -- they picked.
  user_id uuid references users(id) on delete cascade,
  guest_name text,
  guest_email text,
  kind text not null check (kind in ('up', 'down')),
  created_at timestamptz not null default now(),
  constraint comment_reactions_who check ((user_id is not null) <> (guest_email is not null))
);

create unique index if not exists comment_reactions_one_per_user on comment_reactions (comment_id, user_id) where user_id is not null;
create unique index if not exists comment_reactions_one_per_guest on comment_reactions (comment_id, lower(guest_email)) where guest_email is not null;
create index if not exists comment_reactions_creative on comment_reactions (creative_id);

create or replace function set_ids_from_comment()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  select creative_id, agency_id into strict new.creative_id, new.agency_id from comments where id = new.comment_id;
  return new;
end;
$$;

drop trigger if exists comment_reactions_set_ids on comment_reactions;
create trigger comment_reactions_set_ids
  before insert or update of comment_id on comment_reactions
  for each row execute function set_ids_from_comment();

alter table comment_reactions enable row level security;

drop policy if exists comment_reactions_select on comment_reactions;
create policy comment_reactions_select on comment_reactions for select to authenticated
  using (exists (select 1 from comments c where c.id = comment_reactions.comment_id and c.deleted_at is null));

revoke all on comment_reactions from anon;
grant select on comment_reactions to authenticated;

-- Live, as comments are.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'comment_reactions'
  ) then
    alter publication supabase_realtime add table comment_reactions;
  end if;
end $$;

-- Someone signed in: up, down, or the same again to take it back. Returns
-- their reaction now (null when taken back).
create or replace function toggle_comment_reaction(p_comment_id uuid, p_kind text)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  c comments;
  v_existing comment_reactions;
begin
  if auth.uid() is null then
    raise exception 'Sign in to react to a comment';
  end if;
  if p_kind not in ('up', 'down') then
    raise exception 'A reaction is up or down';
  end if;
  select * into c from comments where id = p_comment_id and deleted_at is null;
  -- Only a comment they can see: the comments' own rule.
  if not found or not (
    c.agency_id in (select current_agency_ids())
    and (
      c.creative_id in (select my_staff_creative_ids())
      or (c.visibility = 'public' and c.creative_id in (select my_client_creative_ids()))
    )
  ) then
    raise exception 'You can''t react to this comment';
  end if;

  select * into v_existing from comment_reactions where comment_id = c.id and user_id = auth.uid();
  if found and v_existing.kind = p_kind then
    delete from comment_reactions where id = v_existing.id;
    return jsonb_build_object('kind', null);
  elsif found then
    update comment_reactions set kind = p_kind, created_at = now() where id = v_existing.id;
  else
    insert into comment_reactions (comment_id, user_id, kind) values (c.id, auth.uid(), p_kind);
  end if;
  return jsonb_build_object('kind', p_kind);
end;
$$;

revoke all on function toggle_comment_reaction(uuid, text) from public, anon;
grant execute on function toggle_comment_reaction(uuid, text) to authenticated;

-- A guest on a review link, as the client contact they picked: the link
-- and passcode checked, the contact on the client's list, and the comment
-- one the link shows (public, on a post it shares).
create or replace function toggle_shared_comment_reaction(
  p_token text,
  p_passcode text,
  p_comment_id uuid,
  p_kind text,
  p_guest_email text
)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_link shared_links%rowtype;
  v_name text;
  c comments;
  v_existing comment_reactions;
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
  if p_kind not in ('up', 'down') then
    return jsonb_build_object('status', 'bad_kind');
  end if;
  v_name := shared_link_contact_name(v_link, p_guest_email);
  if v_name is null then
    return jsonb_build_object('status', 'not_on_client');
  end if;
  select * into c from comments where id = p_comment_id and deleted_at is null;
  if not found or c.visibility <> 'public'
     or not coalesce(c.creative_id = any(shared_link_allowed_creative_ids(v_link)), false) then
    return jsonb_build_object('status', 'not_allowed');
  end if;

  select * into v_existing from comment_reactions
  where comment_id = c.id and lower(guest_email) = lower(trim(p_guest_email));
  if found and v_existing.kind = p_kind then
    delete from comment_reactions where id = v_existing.id;
    return jsonb_build_object('status', 'ok', 'kind', null);
  elsif found then
    update comment_reactions set kind = p_kind, guest_name = v_name, created_at = now() where id = v_existing.id;
  else
    insert into comment_reactions (comment_id, guest_name, guest_email, kind)
    values (c.id, v_name, lower(trim(p_guest_email)), p_kind);
  end if;
  return jsonb_build_object('status', 'ok', 'kind', p_kind);
end;
$$;

revoke all on function toggle_shared_comment_reaction(text, text, uuid, text, text) from public;
grant execute on function toggle_shared_comment_reaction(text, text, uuid, text, text) to anon, authenticated;
