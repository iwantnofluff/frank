-- Phase 181 — hiding and deleting a set of ideas (decided directly, 29 Nov
-- 2026: both). Hide folds a set out of sight for everyone, kept and still
-- teaching Frank, and can be undone; anyone on the team who can see the
-- client may. Delete removes a set and its ideas and concepts for good;
-- Owners and Admins only. A post already added to the planner stays (its
-- concept only pointed at it).

alter table concept_requests add column if not exists hidden_at timestamptz;
alter table concept_requests add column if not exists hidden_by uuid references users (id) on delete set null;

drop policy if exists concept_requests_update on concept_requests;
create policy concept_requests_update on concept_requests for update
  using (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)))
  with check (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)));

drop policy if exists concept_requests_delete on concept_requests;
create policy concept_requests_delete on concept_requests for delete
  using (is_agency_admin(agency_id) and client_id in (select visible_client_ids(agency_id)));
-- Its concepts go with it (on delete cascade), which needs their own
-- delete policy for the same people.
drop policy if exists concepts_delete on concepts;
create policy concepts_delete on concepts for delete
  using (is_agency_admin(agency_id) and client_id in (select visible_client_ids(agency_id)));
