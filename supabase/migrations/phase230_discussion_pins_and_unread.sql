-- Phase 230 — pinned threads and an unread count in a project's Discussion
-- (decided directly, 21 Dec 2026).
--
-- 1. Pins: anyone on the project's team pins or unpins a thread (not a
--    reply), for everyone to see it pinned at the top. A message's own
--    update stays its author's (phase84), so pinning goes through
--    set_discussion_pin, which checks the caller is on the project's team;
--    the guard refuses a pin set any other way.
-- 2. Unread: when each person last opened a project's Discussion
--    (project_discussion_reads, theirs alone), and how many messages and
--    replies others have posted since (discussion_unread_count). Counting
--    starts from this release: someone who's never opened it counts what's
--    posted from 21 Dec 2026, so nobody opens Frank to old conversations.

-- 1. Pins.
alter table project_discussion
  add column if not exists pinned_at timestamptz,
  add column if not exists pinned_by uuid references users (id) on delete set null;

create or replace function project_discussion_guard()
returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if tg_op = 'INSERT' then
    new.author_id := auth.uid();
    new.created_at := now();
    new.edited_at := null;
    new.deleted_at := null;
    new.pinned_at := null;
    new.pinned_by := null;
    if new.parent_id is not null and not exists (
      select 1 from project_discussion d
      where d.id = new.parent_id and d.project_id = new.project_id and d.parent_id is null
    ) then
      raise exception 'A reply goes under a thread in the same project';
    end if;
    return new;
  end if;
  if new.author_id <> old.author_id or new.project_id <> old.project_id
     or new.parent_id is distinct from old.parent_id or new.created_at <> old.created_at then
    raise exception 'Only a message''s words can change';
  end if;
  -- A pin only through set_discussion_pin (marked below for this message).
  if (new.pinned_at, new.pinned_by) is distinct from (old.pinned_at, old.pinned_by)
     and coalesce(current_setting('frank.discussion_pin', true), '') <> new.id::text then
    raise exception 'Pin a thread with Pin';
  end if;
  if old.deleted_at is not null then
    raise exception 'This message was deleted';
  end if;
  if new.body is distinct from old.body and new.deleted_at is null then
    new.edited_at := now();
  end if;
  -- A deleted thread isn't pinned any more.
  if new.deleted_at is not null and old.deleted_at is null then
    new.pinned_at := null;
    new.pinned_by := null;
  end if;
  return new;
end;
$$;

create or replace function set_discussion_pin(p_message_id uuid, p_pinned boolean)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  m project_discussion;
begin
  if auth.uid() is null then
    raise exception 'Sign in to pin';
  end if;
  select * into m from project_discussion where id = p_message_id for update;
  if not found or not (m.project_id in (select staff_visible_project_ids(m.agency_id))) then
    raise exception 'You can''t pin this' using errcode = '42501';
  end if;
  if m.parent_id is not null then
    raise exception 'Only a thread can be pinned, not a reply';
  end if;
  if m.deleted_at is not null then
    raise exception 'This message was deleted';
  end if;
  perform set_config('frank.discussion_pin', m.id::text, true);
  update project_discussion
  set pinned_at = case when p_pinned then now() end,
      pinned_by = case when p_pinned then auth.uid() end
  where id = m.id;
  perform set_config('frank.discussion_pin', '', true);
end;
$$;
revoke all on function set_discussion_pin(uuid, boolean) from public, anon;
grant execute on function set_discussion_pin(uuid, boolean) to authenticated;

-- 2. Unread.
create table if not exists project_discussion_reads (
  user_id uuid not null references users (id) on delete cascade,
  project_id uuid not null references projects (id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (user_id, project_id)
);
alter table project_discussion_reads enable row level security;
drop policy if exists project_discussion_reads_own on project_discussion_reads;
create policy project_discussion_reads_own on project_discussion_reads
  for select using (user_id = auth.uid());

-- Opened now, by whoever's signed in, on a project they're on the team of.
create or replace function mark_discussion_read(p_project_id uuid)
returns void
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_agency uuid;
begin
  if auth.uid() is null then
    return;
  end if;
  select agency_id into v_agency from projects where id = p_project_id;
  if v_agency is null or not (p_project_id in (select staff_visible_project_ids(v_agency))) then
    return;
  end if;
  insert into project_discussion_reads (user_id, project_id, read_at)
  values (auth.uid(), p_project_id, now())
  on conflict (user_id, project_id) do update set read_at = excluded.read_at;
end;
$$;
revoke all on function mark_discussion_read(uuid) from public, anon;
grant execute on function mark_discussion_read(uuid) to authenticated;

-- Others' messages and replies since the caller last opened it (from this
-- release for someone who hasn't), not deleted. Read under the caller's
-- own access (project_discussion's RLS).
create or replace function discussion_unread_count(p_project_id uuid)
returns int
language sql stable security invoker set search_path = public, extensions as $$
  select count(*)::int
  from project_discussion d
  where d.project_id = p_project_id
    and d.deleted_at is null
    and d.author_id <> auth.uid()
    and d.created_at > coalesce(
      (select r.read_at from project_discussion_reads r where r.user_id = auth.uid() and r.project_id = p_project_id),
      '2026-12-21 00:00:00+00'::timestamptz
    );
$$;
revoke all on function discussion_unread_count(uuid) from public, anon;
grant execute on function discussion_unread_count(uuid) to authenticated;
