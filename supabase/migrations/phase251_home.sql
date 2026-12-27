-- Phase 251 — the team's Home page.
--
-- Decided directly (27 Dec 2026): a Home for the team, first after signing
-- in, with what needs each person today.
--
-- 1. Clients starred, as projects are (phase213): the person's own, in the
--    workspace the client is in, shown while they can still see it. The
--    team's only, as Home is.
create table if not exists starred_clients (
  user_id uuid not null references users (id) on delete cascade,
  client_id uuid not null references clients (id) on delete cascade,
  agency_id uuid not null references agencies (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, client_id)
);
create index if not exists starred_clients_user on starred_clients (user_id, agency_id, created_at);
create index if not exists starred_clients_client on starred_clients (client_id);
create index if not exists starred_clients_agency on starred_clients (agency_id);

-- Its workspace from the client, never from the caller.
drop trigger if exists starred_clients_set_agency_id on starred_clients;
create trigger starred_clients_set_agency_id
  before insert on starred_clients
  for each row execute function set_agency_id_from_client();

alter table starred_clients enable row level security;

drop policy if exists starred_clients_select on starred_clients;
create policy starred_clients_select on starred_clients
  for select using (
    user_id = (select auth.uid())
    and agency_id in (select my_staff_agency_ids())
    and client_id in (select my_staff_visible_client_ids())
  );

drop policy if exists starred_clients_insert on starred_clients;
create policy starred_clients_insert on starred_clients
  for insert with check (
    user_id = (select auth.uid())
    and agency_id in (select my_staff_agency_ids())
    and client_id in (select my_staff_visible_client_ids())
  );

drop policy if exists starred_clients_delete on starred_clients;
create policy starred_clients_delete on starred_clients
  for delete using (user_id = (select auth.uid()));

revoke all on starred_clients from anon;
grant select, insert, delete on starred_clients to authenticated;

-- 2. When each post now with its client was sent: the last time it came
--    into Client Review with nothing against it, so one sent back after
--    changes counts from then. The stage log itself is read by Owners and
--    Admins only (phase71); this gives the team that one date, for the
--    posts of the projects they can see.
create or replace function review_sent_at()
returns table (creative_id uuid, sent_at timestamptz)
language sql stable security definer set search_path = public, extensions as $$
  select c.id,
         (select max(e.at) from creative_stage_events e
          where e.creative_id = c.id and e.to_stage = 4 and e.exception is null)
  from creatives c
  where c.project_id in (select my_staff_visible_project_ids())
    and c.stage = 4 and c.exception is null and c.archived_at is null;
$$;
revoke all on function review_sent_at() from public, anon;
grant execute on function review_sent_at() to authenticated;
