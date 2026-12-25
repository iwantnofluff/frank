-- Phase 237 — each connected Instagram account's counts, a row a day.
--
-- Decided directly (25 Dec 2026), for a client's analytics page: Instagram
-- only gives today's follower count, and instagram_connections keeps just
-- the latest, so growth can only be shown from days saved as they pass.
-- The nightly run saves one (lib/instagram/daily-counts.ts), and so do
-- connecting the account and opening the client's live feed.
--
-- They go with the connection, as the privacy policy says of everything
-- kept from an account: disconnecting it here, removing Frank at Instagram
-- or a deletion request deletes them. Reconnecting the same account keeps
-- its connection, so its history carries on; another account in its place
-- starts afresh (saveConnection).

create table if not exists instagram_daily_counts (
  connection_id uuid not null references instagram_connections(id) on delete cascade,
  -- The day it was read, in UTC.
  on_date date not null,
  agency_id uuid not null references agencies(id) on delete cascade,
  client_id uuid not null references clients(id) on delete cascade,
  followers_count integer,
  follows_count integer,
  media_count integer,
  read_at timestamptz not null default now(),
  primary key (connection_id, on_date)
);
create index if not exists instagram_daily_counts_client_idx on instagram_daily_counts (client_id, on_date);
create index if not exists instagram_daily_counts_agency_idx on instagram_daily_counts (agency_id);

drop trigger if exists instagram_daily_counts_set_agency_id on instagram_daily_counts;
create trigger instagram_daily_counts_set_agency_id
  before insert or update of client_id on instagram_daily_counts
  for each row execute function set_agency_id_from_client();

-- Read by the team who can see the client, as its connection is; written
-- only by the server.
alter table instagram_daily_counts enable row level security;
revoke all on instagram_daily_counts from public, anon, authenticated;
grant select on instagram_daily_counts to authenticated;
grant all on instagram_daily_counts to service_role;
drop policy if exists instagram_daily_counts_select on instagram_daily_counts;
create policy instagram_daily_counts_select on instagram_daily_counts for select to authenticated
  using (client_id in (select staff_visible_client_ids(agency_id)));
