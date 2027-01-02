-- Phase 262: a post's collection (decided directly, 2 Jan 2027).
--
-- An optional label on a post ("Diwali 2027"), to filter by. One list a
-- client, shared by all its projects and planners; one collection a post.
-- Everyone who can see the client reads the list, its own people too. Any
-- of the team who can see the client adds one; only Owners and Admins
-- rename one. They delete any, and whoever made one deletes it too.
-- Deleting one takes it off its posts, which stay.
--
-- One nobody has used for over a month is asked about: its maker, and the
-- Owners and Admins, can delete it or keep it another month. Used is being
-- put on a post, or being on a post dated since (one still to come, or one
-- this last month): a collection that's running isn't asked about.
--
-- A project moved to another client takes its posts' collections with it: the
-- new client gets one of the same name where it hasn't one.

create table if not exists collections (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now(),
  -- When it was last put on a post; when it was made, until it is.
  last_used_at timestamptz not null default now(),
  -- When someone asked about it chose to keep it.
  kept_at timestamptz
);
-- "Diwali" and "diwali" are one.
create unique index if not exists collections_client_name_key on collections (client_id, lower(name));
create index if not exists collections_agency_idx on collections (agency_id);
create index if not exists collections_created_by_idx on collections (created_by);

drop trigger if exists collections_set_agency_id on collections;
create trigger collections_set_agency_id
  before insert or update on collections
  for each row execute function set_agency_id_from_client();

-- Its name tidied, and who added it, from the database.
create or replace function collections_tidy() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  new.name := btrim(regexp_replace(new.name, '\s+', ' ', 'g'));
  if tg_op = 'INSERT' and auth.uid() is not null then new.created_by := auth.uid(); end if;
  return new;
end;
$$;
revoke all on function collections_tidy() from public, anon, authenticated;
drop trigger if exists collections_tidy on collections;
create trigger collections_tidy before insert or update on collections
  for each row execute function collections_tidy();

drop trigger if exists zz_read_only_guard on collections;
create trigger zz_read_only_guard before insert or update or delete on collections
  for each row execute function block_writes_when_read_only();

-- The rules, each against a set worked out once per query.
alter table collections enable row level security;
revoke all on collections from public, anon, authenticated;
grant select, insert, delete on collections to authenticated;
grant update (name) on collections to authenticated;
grant all on collections to service_role;
drop policy if exists collections_select on collections;
create policy collections_select on collections for select to authenticated
  using (agency_id in (select current_agency_ids()) and client_id in (select my_visible_client_ids()));
drop policy if exists collections_insert on collections;
create policy collections_insert on collections for insert to authenticated
  with check (client_id in (select my_staff_visible_client_ids()));
drop policy if exists collections_update on collections;
create policy collections_update on collections for update to authenticated
  using (agency_id in (select my_unrestricted_agency_ids()))
  with check (agency_id in (select my_unrestricted_agency_ids()));
drop policy if exists collections_delete on collections;
create policy collections_delete on collections for delete to authenticated
  using (
    agency_id in (select my_unrestricted_agency_ids())
    or (created_by = (select auth.uid()) and client_id in (select my_staff_visible_client_ids()))
  );

alter table creatives add column if not exists collection_id uuid references collections(id) on delete set null;
create index if not exists creatives_collection_idx on creatives (collection_id) where collection_id is not null;

-- Only ever one of its own client's.
create or replace function creatives_check_collection() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.collection_id is null or exists (
    select 1 from collections c join projects p on p.client_id = c.client_id
    where c.id = new.collection_id and p.id = new.project_id
  ) then
    return new;
  end if;
  -- A post moved to another client's project leaves its collection behind.
  if tg_op = 'UPDATE' and new.collection_id is not distinct from old.collection_id then
    new.collection_id := null;
    return new;
  end if;
  raise exception 'That collection isn''t one of this client''s';
end;
$$;
revoke all on function creatives_check_collection() from public, anon, authenticated;
drop trigger if exists creatives_check_collection on creatives;
create trigger creatives_check_collection
  before insert or update of collection_id, project_id on creatives
  for each row execute function creatives_check_collection();

-- Put on a post: used now.
create or replace function creatives_use_collection() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.collection_id is not null and (tg_op = 'INSERT' or new.collection_id is distinct from old.collection_id) then
    -- Once, however many posts are changed together.
    update collections set last_used_at = now() where id = new.collection_id and last_used_at < now();
  end if;
  return null;
end;
$$;
revoke all on function creatives_use_collection() from public, anon, authenticated;
drop trigger if exists creatives_use_collection on creatives;
create trigger creatives_use_collection
  after insert or update of collection_id on creatives
  for each row execute function creatives_use_collection();

create or replace function projects_carry_collections() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into collections (client_id, agency_id, name)
  select distinct new.client_id, new.agency_id, c.name
  from creatives p join collections c on c.id = p.collection_id
  where p.project_id = new.id
  on conflict do nothing;
  update creatives p set collection_id = theirs.id
  from collections was join collections theirs on theirs.client_id = new.client_id and lower(theirs.name) = lower(was.name)
  where p.project_id = new.id and was.id = p.collection_id and was.client_id <> new.client_id;
  return null;
end;
$$;
revoke all on function projects_carry_collections() from public, anon, authenticated;
drop trigger if exists projects_carry_collections on projects;
create trigger projects_carry_collections
  after update of client_id on projects
  for each row when (old.client_id is distinct from new.client_id)
  execute function projects_carry_collections();

-- A duplicated post keeps its collection (phase226's, unchanged otherwise).
create or replace function duplicate_creatives(p_creative_ids uuid[])
returns uuid[]
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  r creatives%rowtype;
  v_ids uuid[] := '{}';
  v_id uuid;
  v_position int;
begin
  for r in
    select * from creatives where id = any(p_creative_ids) order by project_id, position
  loop
    -- After every post in its project, so it lists straight after the
    -- original on the same day and time.
    select coalesce(max(position), -1) + 1 into v_position from creatives where project_id = r.project_id;
    insert into creatives (
      project_id, name, format, formats, platforms, destination, stage, exception, status_id,
      lead_user_id, team_user_ids, concept, reference_url, reference_urls, approach_notes, slide_notes,
      scheduled_at, added_on, due_on, publish_on, slide_count, sizes, cx, language, collection_id, caption_count, headline_count, position, created_by
    ) values (
      r.project_id, r.name || ' (Copy)', r.format, r.formats, r.platforms, r.destination, r.stage, r.exception, r.status_id,
      r.lead_user_id, r.team_user_ids, r.concept, r.reference_url, r.reference_urls, r.approach_notes, r.slide_notes,
      r.scheduled_at, r.added_on, r.due_on, r.publish_on, r.slide_count, r.sizes, coalesce(r.cx, '{}'::jsonb), r.language, r.collection_id, r.caption_count, r.headline_count, v_position, auth.uid()
    )
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  if coalesce(array_length(v_ids, 1), 0) <> coalesce(array_length(p_creative_ids, 1), 0) then
    raise exception 'Some of those posts couldn''t be duplicated';
  end if;
  return v_ids;
end;
$$;

revoke execute on function duplicate_creatives(uuid[]) from public, anon;
grant execute on function duplicate_creatives(uuid[]) to authenticated;

-- A client's collections with what Project Settings lists. Counted over
-- every project of the client, not only those the person asking is on:
-- what a delete would reach.
create or replace function collections_overview(p_client_id uuid)
returns table (id uuid, name text, created_at timestamptz, created_by_name text, posts int, last_used_at timestamptz, can_rename boolean, can_delete boolean)
language sql stable security definer set search_path = public, extensions as $$
  select c.id, c.name, c.created_at, u.name,
    (select count(*)::int from creatives p where p.collection_id = c.id),
    case when exists (select 1 from creatives p where p.collection_id = c.id) or c.last_used_at > c.created_at then c.last_used_at end,
    c.agency_id in (select my_unrestricted_agency_ids()),
    c.agency_id in (select my_unrestricted_agency_ids()) or c.created_by is not distinct from auth.uid()
  from collections c left join users u on u.id = c.created_by
  where c.client_id = p_client_id and p_client_id in (select my_staff_visible_client_ids())
  order by c.last_used_at desc;
$$;
revoke execute on function collections_overview(uuid) from public, anon;
grant execute on function collections_overview(uuid) to authenticated;

-- Those the person asking could delete that nobody has used for over a
-- month. None in a workspace that can't be changed, or on an archived or
-- the sample client.
create or replace function unused_collections()
returns table (id uuid, name text, client_id uuid, client_name text, posts int, last_used_at timestamptz)
language sql stable security definer set search_path = public, extensions as $$
  select c.id, c.name, c.client_id, cl.name,
    (select count(*)::int from creatives p where p.collection_id = c.id),
    case when exists (select 1 from creatives p where p.collection_id = c.id) or c.last_used_at > c.created_at then c.last_used_at end
  from collections c join clients cl on cl.id = c.client_id
  where c.client_id in (select my_staff_visible_client_ids())
    and (c.agency_id in (select my_unrestricted_agency_ids()) or c.created_by = auth.uid())
    and c.last_used_at < now() - interval '1 month'
    and (c.kept_at is null or c.kept_at < now() - interval '1 month')
    and cl.archived_at is null and not cl.is_sample
    and not agency_read_only(c.agency_id)
    and not exists (
      select 1 from creatives p
      where p.collection_id = c.id and p.archived_at is null
        and greatest(p.scheduled_at, p.due_on::timestamptz, p.publish_on::timestamptz) > now() - interval '1 month'
    )
  order by cl.name, c.last_used_at;
$$;
revoke execute on function unused_collections() from public, anon;
grant execute on function unused_collections() to authenticated;

-- Kept another month, by anyone it was asked of.
create or replace function keep_collections(p_ids uuid[])
returns int
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_kept int;
begin
  update collections c set kept_at = now()
  where c.id = any(p_ids) and c.client_id in (select my_staff_visible_client_ids())
    and (c.agency_id in (select my_unrestricted_agency_ids()) or c.created_by = auth.uid());
  get diagnostics v_kept = row_count;
  return v_kept;
end;
$$;
revoke execute on function keep_collections(uuid[]) from public, anon;
grant execute on function keep_collections(uuid[]) to authenticated;

notify pgrst, 'reload schema';
