-- Phase 253 — "Not Today" on the Dashboard's To Do.
--
-- Decided directly (28 Dec 2026): To Do is worked out from the posts, so
-- the one thing kept is what a person has put off, and until when (their
-- next midnight). By kind as well as post: putting off its copy doesn't
-- hide the client's new comment on it. The person's own, the team's only.
create table if not exists todo_put_off (
  user_id uuid not null references users (id) on delete cascade,
  creative_id uuid not null references creatives (id) on delete cascade,
  kind text not null check (kind in ('changes', 'reply', 'content', 'finish', 'check', 'chase')),
  agency_id uuid not null references agencies (id) on delete cascade,
  until timestamptz not null,
  primary key (user_id, creative_id, kind)
);
create index if not exists todo_put_off_user on todo_put_off (user_id, until);
create index if not exists todo_put_off_creative on todo_put_off (creative_id);
create index if not exists todo_put_off_agency on todo_put_off (agency_id);

-- Its workspace from the post, never from the caller.
drop trigger if exists todo_put_off_set_agency_id on todo_put_off;
create trigger todo_put_off_set_agency_id
  before insert or update on todo_put_off
  for each row execute function set_agency_id_from_creative();

alter table todo_put_off enable row level security;

drop policy if exists todo_put_off_select on todo_put_off;
create policy todo_put_off_select on todo_put_off
  for select using (user_id = (select auth.uid()) and agency_id in (select my_staff_agency_ids()));

drop policy if exists todo_put_off_insert on todo_put_off;
create policy todo_put_off_insert on todo_put_off
  for insert with check (user_id = (select auth.uid()) and creative_id in (select my_staff_creative_ids()));

drop policy if exists todo_put_off_update on todo_put_off;
create policy todo_put_off_update on todo_put_off
  for update using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and creative_id in (select my_staff_creative_ids()));

drop policy if exists todo_put_off_delete on todo_put_off;
create policy todo_put_off_delete on todo_put_off
  for delete using (user_id = (select auth.uid()));

revoke all on todo_put_off from anon;
grant select, insert, update, delete on todo_put_off to authenticated;
