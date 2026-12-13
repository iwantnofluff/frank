-- Phase 218 — announcements to the workspace (decided directly, 13 Dec
-- 2026): an Owner (the Primary Owner or an Owner) writes one in Workspace
-- Settings → General → Announcements, a title and a message, to the team
-- alone or to the team and every client's people, picked each time. Each
-- recipient gets it as a pop-up, and in the bell, as a notification
-- (kind 'announcement'), made here, one each, by the database. Not the
-- sender. In Frank only: nothing is emailed.

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies (id) on delete cascade,
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 2000),
  audience text not null check (audience in ('team', 'everyone')),
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists announcements_agency on announcements (agency_id, created_at desc);

alter table announcements enable row level security;

-- Read: the workspace's team, every one; a client's people, those sent to
-- everyone.
drop policy if exists announcements_select on announcements;
create policy announcements_select on announcements
  for select using (
    agency_id in (select current_agency_ids())
    and (audience = 'everyone' or is_agency_staff(agency_id))
  );

-- Sent: by an Owner, as themselves. Never changed or taken back once sent.
drop policy if exists announcements_insert on announcements;
create policy announcements_insert on announcements
  for insert with check (
    created_by = (select auth.uid())
    and is_agency_owner_or_above(agency_id)
  );

grant select, insert on announcements to authenticated;

-- A notification of the new kind, pointing at its announcement.
alter table notifications drop constraint if exists notifications_kind_check;
alter table notifications add constraint notifications_kind_check check (
  kind = any (array['artwork_removal', 'client_comment', 'client_approval', 'discussion_mention', 'live_unapproved', 'comment_mention', 'announcement'])
);
alter table notifications add column if not exists announcement_id uuid references announcements (id) on delete cascade;

-- One notification for each person it's for, in the app only: the team's
-- active members (no client), and for everyone, each client's people too.
create or replace function announcements_notify()
returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  insert into notifications (agency_id, user_id, kind, announcement_id, in_app, email_due)
  select distinct new.agency_id, m.user_id, 'announcement', new.id, true, false
  from memberships m
  where m.agency_id = new.agency_id
    and m.removed_at is null
    and m.accepted_at is not null
    and m.user_id is distinct from new.created_by
    and (m.client_id is null or new.audience = 'everyone');
  return new;
end;
$$;

drop trigger if exists announcements_notify on announcements;
create trigger announcements_notify
  after insert on announcements
  for each row execute function announcements_notify();
