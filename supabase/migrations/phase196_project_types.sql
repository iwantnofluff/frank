-- Phase 196 — project types, the workspace's own.
--
-- Decided directly (6 Dec 2026): Workspace Settings → General → Project
-- Types. Each workspace keeps its own types under each kind of project
-- (Content Planner, Project), adding, renaming, reordering and removing
-- them, and each type's default columns: a new project of that type starts
-- its Columns step from them, still changeable for that project. Only new
-- projects: an existing project keeps its own columns (decided directly).
-- Was a fixed list in lib/project-types.ts, with Paid Campaign's columns in
-- lib/paid-campaign-columns.ts.
--
-- projects.type stays the type's name as text. Renaming a type renames it
-- on the workspace's projects of that kind too (decided directly);
-- removing one leaves its projects as they are.
--
-- columns: null for Frank's own columns as they come, else the Columns
-- step as it was left: { order, hidden, labels, added }, with Frank's
-- columns by key and the type's own as "new:<n>" in `added`
-- ({ label, type, options }). Kept as data; the app reads it against the
-- columns it has (lib/project-type-columns.ts).

create table project_types (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies (id) on delete cascade,
  delivery delivery_mode not null,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  position int not null default 0,
  columns jsonb check (columns is null or (jsonb_typeof(columns) = 'object' and octet_length(columns::text) <= 65536)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index project_types_name_unique on project_types (agency_id, delivery, lower(btrim(name)));
create index project_types_agency on project_types (agency_id, delivery, position);

create or replace function project_types_touch()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  new.name := btrim(new.name);
  new.updated_at := now();
  return new;
end;
$$;
create trigger project_types_touch
  before insert or update on project_types
  for each row execute function project_types_touch();
create trigger zz_read_only_guard before insert or update or delete on project_types
  for each row execute function block_writes_when_read_only();

-- A type renamed renames it on the workspace's projects of that kind.
-- Definer, so every one of them follows, not just those the Admin can see;
-- projects_details_admin_only still sees the Admin as the caller.
create or replace function project_types_rename_projects()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  update projects
  set type = new.name
  where agency_id = new.agency_id
    and delivery = new.delivery
    and type = old.name;
  return new;
end;
$$;
create trigger project_types_rename_projects
  after update of name on project_types
  for each row when (new.name is distinct from old.name)
  execute function project_types_rename_projects();

-- Read by anyone in the workspace (a client's post window places a type's
-- own fields, as Paid Campaign's were); changed by Owners and Admins.
alter table project_types enable row level security;
create policy project_types_select on project_types
  for select using (agency_id in (select current_agency_ids()));
create policy project_types_insert on project_types
  for insert with check (is_agency_admin(agency_id));
create policy project_types_update on project_types
  for update using (is_agency_admin(agency_id)) with check (is_agency_admin(agency_id));
create policy project_types_delete on project_types
  for delete using (is_agency_admin(agency_id));

-- Every workspace starts with the types it had, Paid Campaign with the
-- columns it had.
create or replace function seed_agency_project_types(p_agency_id uuid)
returns void
language sql
security definer
set search_path = public, extensions
as $$
  insert into project_types (agency_id, delivery, name, position, columns)
  values
    (p_agency_id, 'scheduled', 'Social Media', 0, null),
    (p_agency_id, 'scheduled', 'Paid Campaign', 1, '{"order":["language","new:product","creative","new:principles","new:tg","new:objective","new:funnel","type","status","new:headline","postCopy","imageOnText","artwork","concept","voiceover","notes","approach","time","slides","internalFeedback","clientFeedback","altText","lead"],"hidden":["time","slides","internalFeedback","clientFeedback","altText","lead"],"labels":{"creative":"Ad Name","postCopy":"Ad Copy"},"added":{"new:product":{"label":"Product","type":"text","options":null},"new:principles":{"label":"Principles","type":"dropdown","options":[{"value":"reciprocity","label":"Reciprocity"},{"value":"commitment_and_consistency","label":"Commitment and Consistency"},{"value":"social_proof","label":"Social Proof"},{"value":"authority","label":"Authority"},{"value":"liking","label":"Liking"},{"value":"scarcity","label":"Scarcity"},{"value":"unity","label":"Unity"},{"value":"loss_aversion","label":"Loss Aversion"},{"value":"anchoring","label":"Anchoring"},{"value":"framing","label":"Framing"},{"value":"curiosity_gap","label":"Curiosity Gap"},{"value":"urgency","label":"Urgency"},{"value":"specificity","label":"Specificity"},{"value":"endowment_effect","label":"Endowment Effect"},{"value":"decoy_effect","label":"Decoy Effect"},{"value":"zero_price_effect","label":"Zero-Price Effect"},{"value":"contrast","label":"Contrast"},{"value":"storytelling","label":"Storytelling"},{"value":"halo_effect","label":"Halo Effect"}]},"new:tg":{"label":"TG","type":"long_text","options":null},"new:objective":{"label":"Objective","type":"dropdown","options":[{"value":"sales","label":"Sales"},{"value":"awareness","label":"Awareness"},{"value":"retargeting","label":"Retargeting"},{"value":"engagement","label":"Engagement"}]},"new:funnel":{"label":"Funnel","type":"dropdown","options":[{"value":"top","label":"Top"},{"value":"middle","label":"Middle"},{"value":"bottom","label":"Bottom"}]},"new:headline":{"label":"Headline","type":"text","options":null}}}'::jsonb),
    (p_agency_id, 'scheduled', 'Launch', 2, null),
    (p_agency_id, 'scheduled', 'Other', 3, null),
    (p_agency_id, 'continuous', 'Amazon', 0, null),
    (p_agency_id, 'continuous', 'Web', 1, null),
    (p_agency_id, 'continuous', 'Email', 2, null),
    (p_agency_id, 'continuous', 'Print and Events', 3, null),
    (p_agency_id, 'continuous', 'Other', 4, null)
  on conflict do nothing
$$;
revoke all on function seed_agency_project_types(uuid) from public, anon, authenticated;

create or replace function agencies_seed_project_types()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  perform seed_agency_project_types(new.id);
  return new;
end;
$$;
create trigger agencies_seed_project_types
  after insert on agencies
  for each row execute function agencies_seed_project_types();

select seed_agency_project_types(a.id)
from agencies a
where not exists (select 1 from project_types t where t.agency_id = a.id);
