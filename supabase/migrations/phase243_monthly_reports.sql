-- Phase 243 — a client's Report once a month, every post in it.
--
-- Decided directly (25 Dec 2026): a report is generated for a month once
-- it's over, one for each project (or all of them), and Frank's analysis of
-- each post is written with it, kept on it by post. Those made before this,
-- over the last 30 days, stay as they are, with their posts' analyses.
alter table client_reports add column if not exists analyses jsonb not null default '{}'::jsonb
  check (jsonb_typeof(analyses) = 'object' and pg_column_size(analyses) < 400000);

update client_reports r
set analyses = kept.a
from (
  select c.id, jsonb_object_agg(p ->> 'id', p ->> 'analysis') as a
  from client_reports c, jsonb_array_elements(c.snapshot -> 'posts') p
  where coalesce(p ->> 'analysis', '') <> ''
  group by c.id
) kept
where kept.id = r.id and r.analyses = '{}'::jsonb;

create unique index if not exists client_reports_one_a_month on client_reports (client_id, scope, period) where period like 'm:%';

grant insert (analyses), update (analyses) on client_reports to authenticated;
