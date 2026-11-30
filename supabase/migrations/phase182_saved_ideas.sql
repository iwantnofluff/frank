-- Phase 182 — Save for Later (decided directly, 30 Nov 2026).
--
-- On the Concept Generator, anything not yet in the Table is an idea. Any
-- idea, short or written up, can be saved for later into the saver's own
-- folder on the planner; every folder is open to everyone on the project.
-- Decided directly: Save for Later replaces Hold (held ideas move into the
-- folder of whoever held them); saved ideas outlive their set being hidden
-- or deleted; only the folder's owner, or an Owner or Admin, takes an idea
-- out; an idea leaves its folder when it's added to the Table.

alter table concepts add column if not exists project_id uuid references projects (id) on delete cascade;
alter table concepts add column if not exists saved_by uuid references users (id) on delete set null;
alter table concepts add column if not exists saved_at timestamptz;

-- Every idea knows its planner, from its set, so a saved one outlives it.
update concepts c set project_id = r.project_id from concept_requests r where r.id = c.request_id and c.project_id is null;
create or replace function concepts_set_project_id()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  if new.project_id is null and new.request_id is not null then
    select project_id into new.project_id from concept_requests where id = new.request_id;
  end if;
  return new;
end;
$$;
drop trigger if exists concepts_set_project_id on concepts;
create trigger concepts_set_project_id before insert on concepts
  for each row execute function concepts_set_project_id();
create index if not exists concepts_saved_idx on concepts (project_id, saved_by) where saved_at is not null;

-- A deleted set takes its ideas with it, except the saved ones, which are
-- let go of it first.
alter table concepts alter column request_id drop not null;
create or replace function concept_requests_keep_saved()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  update concepts set request_id = null where request_id = old.id and saved_at is not null and creative_id is null;
  return old;
end;
$$;
drop trigger if exists concept_requests_keep_saved on concept_requests;
create trigger concept_requests_keep_saved before delete on concept_requests
  for each row execute function concept_requests_keep_saved();

-- Held ideas become saved, in the folder of whoever held them (or, before
-- that was recorded, whoever asked for the set).
update concepts c
set saved_by = coalesce(c.decided_by, r.created_by), saved_at = now(), state = 'idea'
from concept_requests r
where r.id = c.request_id and c.state = 'held';
alter table concepts drop constraint if exists concepts_state_check;
alter table concepts add constraint concepts_state_check check (state in ('idea', 'ok', 'dismissed', 'written'));

-- Saving is into your own folder; taking an idea out is its owner's, or an
-- Owner's or Admin's, except as it's added to the Table.
create or replace function concepts_guard_saved()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  if auth.uid() is null then
    return new;
  end if;
  if new.saved_at is not null and (old.saved_at is null or new.saved_by is distinct from old.saved_by) then
    if new.saved_by is distinct from auth.uid() then
      raise exception 'You can only save ideas into your own folder';
    end if;
  end if;
  if old.saved_at is not null and new.saved_at is null and new.creative_id is null
     and old.saved_by is distinct from auth.uid() and not is_agency_admin(old.agency_id) then
    raise exception 'Only its owner, or an Owner or Admin, can take an idea out of a folder';
  end if;
  return new;
end;
$$;
drop trigger if exists concepts_guard_saved on concepts;
create trigger concepts_guard_saved before update of saved_at, saved_by on concepts
  for each row execute function concepts_guard_saved();
