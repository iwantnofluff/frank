-- Phase 247: the read rules worked out once per query, everywhere
-- (direct instruction, 26 Dec 2026: pages almost instant).
--
-- Measured read-only on live. Two causes of the time a read takes:
--
-- 1. The four functions that list the clients and projects a person sees
--    asked "is this person an admin here?" once for every client and every
--    project, though the answer can't differ within a query. In (select ...)
--    it's asked once: the lists take a quarter of the time (projects 13ms to
--    3ms, posts 25ms to 6ms), and nearly every read of a post's work uses one.
-- 2. The tables below checked each row with a function call. Reading the
--    stage history took 630ms on average. Each now checks the row against a
--    set worked out once, as phase105 and phase183 did for others.
--
-- Who can see what doesn't change: old and new rules compared on live for
-- every active person before this was applied.

create or replace function visible_client_ids(check_agency_id uuid)
returns setof uuid language sql stable security definer set search_path = public, extensions as $$
  select id from clients
  where agency_id = check_agency_id and (
    (select is_unrestricted_staff(check_agency_id))
    or id in (
    select sca.client_id
    from staff_client_access sca
    join memberships m on m.id = sca.membership_id
    where m.user_id = auth.uid() and m.agency_id = check_agency_id
      and m.client_id is null and m.removed_at is null and m.accepted_at is not null
      and m.role = 'user' and in_request_agency(m.agency_id)
    )
    or id in (select current_client_ids(check_agency_id))
  );
$$;

create or replace function staff_visible_client_ids(check_agency_id uuid)
returns setof uuid language sql stable security definer set search_path = public, extensions as $$
  select id from clients
  where agency_id = check_agency_id
    and (select is_agency_staff(check_agency_id))
    and (
      (select is_unrestricted_staff(check_agency_id))
      or id in (
    select sca.client_id
    from staff_client_access sca
    join memberships m on m.id = sca.membership_id
    where m.user_id = auth.uid() and m.agency_id = check_agency_id
      and m.client_id is null and m.removed_at is null and m.accepted_at is not null
      and m.role = 'user' and in_request_agency(m.agency_id)
      )
    );
$$;

create or replace function visible_project_ids(check_agency_id uuid)
returns setof uuid language sql stable security definer set search_path = public, extensions as $$
  select p.id from projects p
  where p.agency_id = check_agency_id
    and p.client_id in (select visible_client_ids(check_agency_id))
    and ((select is_unrestricted_staff(check_agency_id)) or p.id in (select my_project_ids(check_agency_id)));
$$;

create or replace function staff_visible_project_ids(check_agency_id uuid)
returns setof uuid language sql stable security definer set search_path = public, extensions as $$
  select p.id from projects p
  where p.agency_id = check_agency_id
    and p.client_id in (select staff_visible_client_ids(check_agency_id))
    and ((select is_unrestricted_staff(check_agency_id)) or p.id in (select my_project_ids(check_agency_id)));
$$;

create or replace function my_staff_visible_client_ids()
returns setof uuid language sql stable security definer set search_path = public, extensions as $$
  select staff_visible_client_ids(a) from current_agency_ids() a;
$$;

alter policy agency_billing_select on agency_billing using (agency_id in (select my_unrestricted_agency_ids()));
alter policy agency_knowledge_entries_select on agency_knowledge_entries using (agency_id in (select my_staff_agency_ids()));
alter policy ai_credit_packs_select on ai_credit_packs using (agency_id in (select my_staff_agency_ids()));
alter policy ai_usage_events_select on ai_usage_events using (agency_id in (select my_staff_agency_ids()));
alter policy announcements_select on announcements using (agency_id in (select current_agency_ids()) and (audience = 'everyone' or agency_id in (select my_staff_agency_ids())));
alter policy brand_checks_select on brand_checks using (agency_id in (select my_staff_agency_ids()) and creative_id in (select my_staff_creative_ids()));
alter policy calendar_view_projects_select on calendar_view_projects using (agency_id in (select my_staff_agency_ids()));
alter policy calendar_views_select on calendar_views using (agency_id in (select my_staff_agency_ids()) and (not private or created_by = (select auth.uid())));
alter policy client_contacts_select on client_contacts using (agency_id in (select current_agency_ids()) and client_id in (select my_visible_client_ids()));
alter policy client_monthly_strategies_select on client_monthly_strategies using (agency_id in (select current_agency_ids()) and client_id in (select my_visible_client_ids()));
alter policy client_preferences_select on client_preferences using (agency_id in (select my_staff_agency_ids()) or client_id in (select my_client_ids()));
alter policy client_reports_select on client_reports using (client_id in (select my_staff_visible_client_ids()) and (agency_id in (select my_unrestricted_agency_ids()) or project_ids <@ array(select my_staff_visible_project_ids())));
alter policy client_strategy_overviews_select on client_strategy_overviews using (agency_id in (select current_agency_ids()) and client_id in (select my_visible_client_ids()));
alter policy concept_requests_select on concept_requests using (agency_id in (select my_staff_agency_ids()) and client_id in (select my_visible_client_ids()));
alter policy concepts_select on concepts using (agency_id in (select my_staff_agency_ids()) and client_id in (select my_visible_client_ids()));
alter policy creative_stage_events_select on creative_stage_events using (agency_id in (select my_unrestricted_agency_ids()));
alter policy custom_columns_select on custom_columns using (agency_id in (select current_agency_ids()) and project_id in (select my_visible_project_ids()));
alter policy format_directions_select on format_directions using (agency_id in (select my_staff_agency_ids()));
alter policy framework_levers_select on framework_levers using (agency_id in (select my_staff_agency_ids()));
alter policy instagram_connect_links_select on instagram_connect_links using (agency_id in (select my_unrestricted_agency_ids()));
alter policy instagram_connections_select on instagram_connections using (client_id in (select my_staff_visible_client_ids()));
alter policy instagram_daily_counts_select on instagram_daily_counts using (client_id in (select my_staff_visible_client_ids()));
alter policy month_reviews_select on month_reviews using (agency_id in (select my_staff_agency_ids()) and project_id in (select my_staff_visible_project_ids()));
alter policy plan_requests_select on plan_requests using (agency_id in (select my_unrestricted_agency_ids()));
alter policy post_live_dates_select on post_live_dates using (agency_id in (select my_staff_agency_ids()));
alter policy project_access_select on project_access using (agency_id in (select my_unrestricted_agency_ids()) or membership_id in (select memberships.id from memberships where memberships.user_id = (select auth.uid())));
alter policy project_activity_select on project_activity using (project_id in (select my_staff_visible_project_ids()));
alter policy project_approvers_select on project_approvers using (user_id = (select auth.uid()) or agency_id in (select my_staff_agency_ids()));
alter policy project_discussion_select on project_discussion using (project_id in (select my_staff_visible_project_ids()));
alter policy project_folders_select on project_folders using (agency_id in (select current_agency_ids()) and client_id in (select my_visible_client_ids()));
alter policy project_slack_select on project_slack using (agency_id in (select my_staff_agency_ids()) and project_id in (select my_staff_visible_project_ids()));
alter policy project_slack_list_select on project_slack_list using (agency_id in (select my_staff_agency_ids()) and project_id in (select my_staff_visible_project_ids()));
alter policy proofread_rules_select on proofread_rules using (agency_id in (select my_staff_agency_ids()));
alter policy shared_links_select on shared_links using (project_id in (select my_staff_visible_project_ids()));
alter policy staff_client_access_select on staff_client_access using (agency_id in (select my_unrestricted_agency_ids()));
alter policy stage_statuses_select on stage_statuses using (agency_id in (select my_staff_agency_ids()) and (client_id is null or client_id in (select my_staff_visible_client_ids())));
alter policy starred_projects_select on starred_projects using (user_id = (select auth.uid()) and agency_id in (select current_agency_ids()) and project_id in (select my_visible_project_ids()));
alter policy users_select on users using (id = (select auth.uid()) or id in (
  select m2.user_id from memberships m1 join memberships m2 on m1.agency_id = m2.agency_id
  where m1.user_id = (select auth.uid()) and m1.removed_at is null and in_request_agency(m1.agency_id)));
