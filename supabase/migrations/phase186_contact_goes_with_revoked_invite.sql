-- Phase 186 — a revoked invite takes its name off the review link
-- (reported directly, 1 Dec 2026: a Client invited at a wrong email, the
-- invite revoked and the right one invited, showed twice in a review
-- link's "Who are you?").
--
-- The client's list (client_contacts) follows its Clients' places
-- (sync_client_contact_from_membership): added as they're invited, put
-- away (archived_at) when they're removed. But revoking an invite nobody
-- accepted deletes the place outright (useRevokeInvite), and the trigger
-- only ran on insert and update, so the name stayed. Now a deleted place
-- puts its name away as a removed one does; it comes back if they're
-- invited again, as before.

create or replace function sync_client_contact_from_membership()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_name text;
  v_email text;
begin
  -- Deleted (an invite revoked): its name put away, as for a removal.
  if tg_op = 'DELETE' then
    if old.client_id is not null then
      select u.email into v_email from users u where u.id = old.user_id;
      if v_email is not null then
        update client_contacts set archived_at = coalesce(archived_at, now())
        where client_id = old.client_id and lower(email) = lower(v_email);
      end if;
    end if;
    return old;
  end if;

  select coalesce(nullif(btrim(u.name), ''), u.email), u.email into v_name, v_email
  from users u where u.id = new.user_id;
  if v_email is null then return new; end if;

  if tg_op = 'UPDATE' and old.client_id is not null and old.client_id is distinct from new.client_id then
    update client_contacts set archived_at = coalesce(archived_at, now())
    where client_id = old.client_id and lower(email) = lower(v_email);
  end if;

  if new.client_id is null then return new; end if;

  if new.removed_at is not null then
    update client_contacts set archived_at = coalesce(archived_at, now())
    where client_id = new.client_id and lower(email) = lower(v_email);
    return new;
  end if;

  update client_contacts set name = v_name, archived_at = null
  where client_id = new.client_id and lower(email) = lower(v_email);
  if not found then
    insert into client_contacts (agency_id, client_id, name, email)
    values (new.agency_id, new.client_id, v_name, v_email);
  end if;
  return new;
end;
$$;

drop trigger if exists sync_client_contact on memberships;
create trigger sync_client_contact
  after insert or update of accepted_at, removed_at, client_id or delete on memberships
  for each row execute function sync_client_contact_from_membership();

-- The names already left behind this way: on the list, with no place at
-- the client at all (checked before this was written: one on live, the
-- report's own).
update client_contacts cc set archived_at = now()
where cc.archived_at is null
  and not exists (
    select 1 from memberships m join users u on u.id = m.user_id
    where m.client_id = cc.client_id and lower(u.email) = lower(cc.email)
  );
