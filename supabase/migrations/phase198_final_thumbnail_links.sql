-- Phase 198 — a post's final thumbnail link.
--
-- Decided directly (7 Dec 2026): beside Final Asset (phase126), a link to
-- where a video post's finished thumbnail is (a Google Drive folder, say),
-- entered in the post window's Content tab after Final Asset. The table's
-- Creative cell then shows Final Thumbnail under Final Asset. One link a
-- post, changed by replacing it. The team's only, as Final Asset is: kept
-- apart from creatives, which clients can read. A change is in the
-- project's Activity Log.

create table creative_thumbnail_links (
  creative_id uuid primary key references creatives (id) on delete cascade,
  agency_id uuid not null references agencies (id),
  url text not null check (url ~* '^https?://' and length(url) <= 2000),
  updated_by uuid references users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create trigger creative_thumbnail_links_set_agency_id
  before insert or update of creative_id on creative_thumbnail_links
  for each row execute function set_agency_id_from_creative();
create trigger zz_read_only_guard before insert or update or delete on creative_thumbnail_links
  for each row execute function block_writes_when_read_only();

-- Worked out once per query (phase183's my_staff_creative_ids), as Final
-- Asset's are.
alter table creative_thumbnail_links enable row level security;
create policy creative_thumbnail_links_select on creative_thumbnail_links
  for select using (creative_id in (select my_staff_creative_ids()));
create policy creative_thumbnail_links_insert on creative_thumbnail_links
  for insert with check (creative_id in (select my_staff_creative_ids()));
create policy creative_thumbnail_links_update on creative_thumbnail_links
  for update using (creative_id in (select my_staff_creative_ids())) with check (creative_id in (select my_staff_creative_ids()));
create policy creative_thumbnail_links_delete on creative_thumbnail_links
  for delete using (creative_id in (select my_staff_creative_ids()));

-- Into the project's Activity Log, as Final Asset's are.
create or replace function creative_thumbnail_links_log()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_id uuid := coalesce(new.creative_id, old.creative_id);
  c record;
begin
  select project_id, name into c from creatives where id = v_id;
  if found then
    perform log_project_activity(c.project_id, v_id, 'post_edited',
      jsonb_build_object('post', c.name, 'fields', jsonb_build_array('Final Thumbnail')));
  end if;
  return coalesce(new, old);
end;
$$;

create trigger creative_thumbnail_links_log
  after insert or update of url or delete on creative_thumbnail_links
  for each row execute function creative_thumbnail_links_log();

notify pgrst, 'reload schema';
