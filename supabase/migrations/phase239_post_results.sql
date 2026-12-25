-- Phase 239 — how each live post did, for a client's Report.
--
-- Decided directly (25 Dec 2026): the Report goes through the period's posts
-- one by one, as the agency's own report to the client does: its figures,
-- what Frank makes of it, and what to do next.
--
-- What Instagram gives (likes and comments with today's permission; more
-- once Frank has another) sits on the post's live date, which is already
-- what's kept of an account's own posts, and already deleted when Meta asks.
alter table post_live_dates add column if not exists figures jsonb;
alter table post_live_dates add column if not exists figures_at timestamptz;

-- The team's own: figures typed in that Instagram doesn't give, and the
-- analysis, drafted by Frank or written.
create table if not exists post_results (
  creative_id uuid primary key references creatives(id) on delete cascade,
  agency_id uuid not null references agencies(id) on delete cascade,
  typed jsonb not null default '{}'::jsonb check (jsonb_typeof(typed) = 'object' and pg_column_size(typed) < 2000),
  analysis text not null default '' check (char_length(analysis) <= 4000),
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id) on delete set null
);
create index if not exists post_results_agency_idx on post_results (agency_id);
create index if not exists post_results_updated_by_idx on post_results (updated_by);

-- Frank's words across a project (or "all") and period: what to do next (its
-- body), and what stood out, to use on a call.
create table if not exists client_report_recommendations (
  client_id uuid not null references clients(id) on delete cascade,
  scope text not null check (scope = 'all' or scope ~ '^[0-9a-f-]{36}$'),
  period text not null check (period ~ '^(30|90|365|m:[0-9]{4}-[0-9]{2})$'),
  agency_id uuid not null references agencies(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 6000),
  updated_at timestamptz not null default now(),
  updated_by uuid references users(id) on delete set null,
  primary key (client_id, scope, period)
);
alter table client_report_recommendations add column if not exists insights text not null default '' check (char_length(insights) <= 6000);
create index if not exists client_report_recommendations_agency_idx on client_report_recommendations (agency_id);
create index if not exists client_report_recommendations_updated_by_idx on client_report_recommendations (updated_by);

drop trigger if exists post_results_set_agency_id on post_results;
create trigger post_results_set_agency_id before insert or update on post_results
  for each row execute function set_agency_id_from_creative();
drop trigger if exists client_report_recommendations_set_agency_id on client_report_recommendations;
create trigger client_report_recommendations_set_agency_id before insert or update on client_report_recommendations
  for each row execute function set_agency_id_from_client();
-- Who and when: the Report's notes' own (phase238).
drop trigger if exists post_results_stamp on post_results;
create trigger post_results_stamp before insert or update on post_results
  for each row execute function client_report_notes_stamp();
drop trigger if exists client_report_recommendations_stamp on client_report_recommendations;
create trigger client_report_recommendations_stamp before insert or update on client_report_recommendations
  for each row execute function client_report_notes_stamp();
drop trigger if exists zz_read_only_guard on post_results;
create trigger zz_read_only_guard before insert or update or delete on post_results
  for each row execute function block_writes_when_read_only();
drop trigger if exists zz_read_only_guard on client_report_recommendations;
create trigger zz_read_only_guard before insert or update or delete on client_report_recommendations
  for each row execute function block_writes_when_read_only();

-- The team who can see the client; its own people never.
alter table post_results enable row level security;
alter table client_report_recommendations enable row level security;
revoke all on post_results, client_report_recommendations from public, anon, authenticated;
grant select, insert, update on post_results, client_report_recommendations to authenticated;
grant all on post_results, client_report_recommendations to service_role;
drop policy if exists post_results_select on post_results;
create policy post_results_select on post_results for select to authenticated
  using (creative_id in (select my_staff_creative_ids()));
drop policy if exists post_results_insert on post_results;
create policy post_results_insert on post_results for insert to authenticated
  with check (creative_id in (select my_staff_creative_ids()));
drop policy if exists post_results_update on post_results;
create policy post_results_update on post_results for update to authenticated
  using (creative_id in (select my_staff_creative_ids()))
  with check (creative_id in (select my_staff_creative_ids()));
drop policy if exists client_report_recommendations_select on client_report_recommendations;
create policy client_report_recommendations_select on client_report_recommendations for select to authenticated
  using (client_id in (select staff_visible_client_ids(agency_id)));
drop policy if exists client_report_recommendations_insert on client_report_recommendations;
create policy client_report_recommendations_insert on client_report_recommendations for insert to authenticated
  with check (client_id in (select staff_visible_client_ids(agency_id)));
drop policy if exists client_report_recommendations_update on client_report_recommendations;
create policy client_report_recommendations_update on client_report_recommendations for update to authenticated
  using (client_id in (select staff_visible_client_ids(agency_id)))
  with check (client_id in (select staff_visible_client_ids(agency_id)));

-- Their AI requests, each its own task, counted like the rest.
alter table ai_usage_events drop constraint if exists ai_usage_events_task_check;
alter table ai_usage_events add constraint ai_usage_events_task_check check (task = any (array[
  'copy_chat', 'design_direction', 'proofread', 'check', 'check_creative', 'check_design', 'wiifm_note',
  'voice_post', 'strategy_overview', 'classify_comment', 'ask_frank', 'check_vo', 'month_review',
  'concept_plan', 'concept_write', 'concept_critic', 'detect_language', 'detect_language_backfill',
  'tidy_comment', 'ask_frank_data', 'post_analysis', 'report_recommendations', 'report_insights'
]));
