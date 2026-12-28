-- Phase 257 — who added each of a project's own columns.
--
-- Reported directly (28 Dec 2026): the Columns list said "Made by You" to
-- whoever was looking, as nothing recorded who added one. Now it's kept,
-- set here from who's signed in, never taken from the browser, and left as
-- it is by a rename.
alter table custom_columns add column if not exists created_by uuid references users(id) on delete set null;

create or replace function custom_columns_keep_maker()
returns trigger
language plpgsql set search_path = public, extensions as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(auth.uid(), new.created_by);
  elsif new.created_by is not null and new.created_by is distinct from old.created_by and auth.uid() is not null then
    new.created_by := old.created_by;
  end if;
  return new;
end;
$$;
drop trigger if exists custom_columns_keep_maker on custom_columns;
create trigger custom_columns_keep_maker
  before insert or update on custom_columns
  for each row execute function custom_columns_keep_maker();

-- Those made with their project (the New Project window's Columns step, a
-- moment after it) are its maker's: the one person the Activity Log has
-- adding its people as it was made. Any other's isn't known, and stays so.
update custom_columns c
set created_by = m.who
from (
  select p.id, p.created_at, (array_agg(distinct a.by_user))[1] as who
  from projects p
  join project_activity a on a.project_id = p.id and a.by_user is not null
    and a.kind = 'person_added'
    and a.at between p.created_at - interval '5 seconds' and p.created_at + interval '5 seconds'
  group by p.id, p.created_at
  having count(distinct a.by_user) = 1
) m
where c.project_id = m.id
  and c.created_by is null
  and c.created_at <= m.created_at + interval '1 minute';
