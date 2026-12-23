-- Phase 233 — approval rights don't wait for an account.
--
-- phase232 counted a client person's right only once their invite was
-- accepted (an account made). A review link has never needed one: a
-- client's people pick their name and approve, account or not. On live,
-- 16 of 24 client people had no account yet, so phase232 stopped them
-- approving on links, against the decision that everyone invited before
-- keeps approving (reported and fixed directly, 22 Dec 2026). Not taken
-- off is what counts, for the team and clients alike.

create or replace function can_approve_project(p_project_id uuid, p_user_id uuid)
returns boolean
language sql stable security definer set search_path = public, extensions as $$
  select coalesce(
    (select pa.can_approve from project_approvers pa where pa.project_id = p_project_id and pa.user_id = p_user_id),
    exists (
      select 1 from memberships m
      join projects p on p.id = p_project_id and p.agency_id = m.agency_id
      where m.user_id = p_user_id
        and m.removed_at is null
        and (m.client_id is null or (m.client_id = p.client_id and m.approves_by_default))
    )
  )
$$;
revoke all on function can_approve_project(uuid, uuid) from public, anon, authenticated;
