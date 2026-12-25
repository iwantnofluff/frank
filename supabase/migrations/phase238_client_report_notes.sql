-- Phase 238 — the team's notes for a client's Report.
--
-- Decided directly (25 Dec 2026): a client's Report, opened beside Settings
-- on its projects, has the team's own notes for the next call. One running
-- note a client; the team who can see the client reads and writes it, its
-- own people never do.

create table if not exists client_report_notes (
  client_id uuid primary key references clients(id) on delete cascade,
  agency_id uuid not null references agencies(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 5000),
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id) on delete set null
);
create index if not exists client_report_notes_agency_idx on client_report_notes (agency_id);
create index if not exists client_report_notes_updated_by_idx on client_report_notes (updated_by);

drop trigger if exists client_report_notes_set_agency_id on client_report_notes;
create trigger client_report_notes_set_agency_id
  before insert or update on client_report_notes
  for each row execute function set_agency_id_from_client();

-- Who and when, from the database, never the browser.
create or replace function client_report_notes_stamp() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  new.updated_at := now();
  -- Left alone when the server, or a deleted person's clean-up, writes it.
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  return new;
end;
$$;
revoke all on function client_report_notes_stamp() from public, anon, authenticated;
drop trigger if exists client_report_notes_stamp on client_report_notes;
create trigger client_report_notes_stamp before insert or update on client_report_notes
  for each row execute function client_report_notes_stamp();

drop trigger if exists zz_read_only_guard on client_report_notes;
create trigger zz_read_only_guard before insert or update or delete on client_report_notes
  for each row execute function block_writes_when_read_only();

alter table client_report_notes enable row level security;
revoke all on client_report_notes from public, anon, authenticated;
grant select, insert, update on client_report_notes to authenticated;
grant all on client_report_notes to service_role;
drop policy if exists client_report_notes_select on client_report_notes;
create policy client_report_notes_select on client_report_notes for select to authenticated
  using (client_id in (select staff_visible_client_ids(agency_id)));
drop policy if exists client_report_notes_insert on client_report_notes;
create policy client_report_notes_insert on client_report_notes for insert to authenticated
  with check (client_id in (select staff_visible_client_ids(agency_id)));
drop policy if exists client_report_notes_update on client_report_notes;
create policy client_report_notes_update on client_report_notes for update to authenticated
  using (client_id in (select staff_visible_client_ids(agency_id)))
  with check (client_id in (select staff_visible_client_ids(agency_id)));
