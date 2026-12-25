-- Phase 241 — a client's Reports, generated and kept.
--
-- Decided directly (25 Dec 2026): Frank writes a Report only when someone
-- chooses Generate Report, as it uses AI requests, and every one generated
-- stays open to the team afterwards, its figures as they were that day.
-- Generating again adds another. In place of phase239's
-- client_report_recommendations, which kept only the latest words (never on
-- live with anything in it).
create table if not exists client_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  agency_id uuid not null references agencies(id) on delete cascade,
  -- "all", or the project. Its name is kept, as the project can go.
  scope text not null check (scope = 'all' or scope ~ '^[0-9a-f-]{36}$'),
  -- Whose work it shows. Someone given only some projects (phase46) opens it
  -- only if these are all theirs.
  project_ids uuid[] not null check (cardinality(project_ids) > 0),
  project_name text not null check (char_length(project_name) <= 300),
  period text not null check (period ~ '^(30|90|365|m:[0-9]{4}-[0-9]{2})$'),
  period_label text not null check (char_length(period_label) <= 80),
  -- What the page draws from, as it was (lib/client-report.ts, Snapshot).
  snapshot jsonb not null check (jsonb_typeof(snapshot) = 'object'),
  insights text not null default '' check (char_length(insights) <= 6000),
  recommendations text not null default '' check (char_length(recommendations) <= 6000),
  created_at timestamptz not null default now(),
  created_by uuid references users(id) on delete set null,
  created_by_name text,
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id) on delete set null
);
create index if not exists client_reports_client_idx on client_reports (client_id, created_at desc);
create index if not exists client_reports_agency_idx on client_reports (agency_id);
create index if not exists client_reports_created_by_idx on client_reports (created_by);
create index if not exists client_reports_updated_by_idx on client_reports (updated_by);

drop trigger if exists client_reports_set_agency_id on client_reports;
create trigger client_reports_set_agency_id before insert or update on client_reports
  for each row execute function set_agency_id_from_client();

-- Who generated it, from the caller and never from what's sent.
create or replace function client_reports_stamp() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.created_by := auth.uid();
    new.created_by_name := (select name from users where id = auth.uid());
  end if;
  new.updated_at := now();
  if auth.uid() is not null then new.updated_by := auth.uid(); end if;
  return new;
end;
$$;
revoke all on function client_reports_stamp() from public, anon, authenticated;
drop trigger if exists client_reports_stamp on client_reports;
create trigger client_reports_stamp before insert or update on client_reports
  for each row execute function client_reports_stamp();
drop trigger if exists zz_read_only_guard on client_reports;
create trigger zz_read_only_guard before insert or update or delete on client_reports
  for each row execute function block_writes_when_read_only();

-- The team who can see the client and all the projects in it (someone who
-- sees everything still does once a project is deleted); its own people
-- never. Once kept, only its
-- words can be changed, and nobody deletes one.
alter table client_reports enable row level security;
revoke all on client_reports from public, anon, authenticated;
grant select on client_reports to authenticated;
grant insert (client_id, scope, project_ids, project_name, period, period_label, snapshot, insights, recommendations) on client_reports to authenticated;
grant update (insights, recommendations) on client_reports to authenticated;
grant all on client_reports to service_role;
drop policy if exists client_reports_select on client_reports;
create policy client_reports_select on client_reports for select to authenticated
  using (
    client_id in (select staff_visible_client_ids(agency_id))
    and (is_unrestricted_staff(agency_id) or project_ids <@ array(select staff_visible_project_ids(agency_id)))
  );
drop policy if exists client_reports_insert on client_reports;
create policy client_reports_insert on client_reports for insert to authenticated
  with check (
    client_id in (select staff_visible_client_ids(agency_id))
    and (is_unrestricted_staff(agency_id) or project_ids <@ array(select staff_visible_project_ids(agency_id)))
  );
drop policy if exists client_reports_update on client_reports;
create policy client_reports_update on client_reports for update to authenticated
  using (
    client_id in (select staff_visible_client_ids(agency_id))
    and (is_unrestricted_staff(agency_id) or project_ids <@ array(select staff_visible_project_ids(agency_id)))
  )
  with check (
    client_id in (select staff_visible_client_ids(agency_id))
    and (is_unrestricted_staff(agency_id) or project_ids <@ array(select staff_visible_project_ids(agency_id)))
  );

do $$
begin
  if to_regclass('public.client_report_recommendations') is null then return; end if;
  if exists (select 1 from client_report_recommendations where btrim(body) <> '' or btrim(insights) <> '') then
    raise exception 'client_report_recommendations has words in it';
  end if;
  drop table client_report_recommendations;
end $$;
