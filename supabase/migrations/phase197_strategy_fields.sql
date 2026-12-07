-- Phase 197 — the workspace's own Strategy fields.
--
-- Decided directly (7 Dec 2026): a client's monthly Strategy (phase78)
-- takes fields of the workspace's own as well as its six (Objective to
-- Notes), set once in Workspace Settings → Knowledge → Strategy Fields, so
-- every client has them. Owners and Admins add, rename, reorder and remove
-- them; a field removed is no longer shown or given to Frank.
--
-- A month's text in them is kept on the month, `extra`, by field id. Where
-- a month is read, `extra_fields` (a computed column) gives its filled ones
-- with their names, in the workspace's order, so Draft with Frank and the
-- rest follow them as they do the six.

create table strategy_fields (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 60),
  hint text check (hint is null or char_length(hint) <= 200),
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index strategy_fields_label_unique on strategy_fields (agency_id, lower(btrim(label)));
create index strategy_fields_agency on strategy_fields (agency_id, position);

create or replace function strategy_fields_touch()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  new.label := btrim(new.label);
  new.hint := nullif(btrim(new.hint), '');
  new.updated_at := now();
  return new;
end;
$$;
create trigger strategy_fields_touch
  before insert or update on strategy_fields
  for each row execute function strategy_fields_touch();
create trigger zz_read_only_guard before insert or update or delete on strategy_fields
  for each row execute function block_writes_when_read_only();

-- Read by anyone in the workspace (a client's people read their Strategy);
-- changed by Owners and Admins.
alter table strategy_fields enable row level security;
create policy strategy_fields_select on strategy_fields
  for select using (agency_id in (select current_agency_ids()));
create policy strategy_fields_insert on strategy_fields
  for insert with check (is_agency_admin(agency_id));
create policy strategy_fields_update on strategy_fields
  for update using (is_agency_admin(agency_id)) with check (is_agency_admin(agency_id));
create policy strategy_fields_delete on strategy_fields
  for delete using (is_agency_admin(agency_id));

-- A month's text in them, by field id; written as its six fields are.
alter table client_monthly_strategies
  add column extra jsonb not null default '{}'::jsonb
  check (jsonb_typeof(extra) = 'object' and octet_length(extra::text) <= 65536);

-- The month's filled fields of the workspace's own, named and in order:
-- [{ id, label, value }]. Fields since removed are left out.
create or replace function extra_fields(s client_monthly_strategies)
returns jsonb
language sql
stable
set search_path = public, extensions
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object('id', f.id, 'label', f.label, 'value', btrim(s.extra ->> f.id::text)) order by f.position, f.created_at),
    '[]'::jsonb
  )
  from strategy_fields f
  where f.agency_id = s.agency_id
    and nullif(btrim(s.extra ->> f.id::text), '') is not null
$$;
grant execute on function extra_fields(client_monthly_strategies) to authenticated, service_role;
