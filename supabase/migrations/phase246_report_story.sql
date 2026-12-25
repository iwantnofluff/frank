-- Phase 246 — a client's Report as a document for the client.
--
-- Decided directly (25 Dec 2026): the Report is downloaded and sent to the
-- client, so it also says what the month added up to, the strategy it was
-- made to and how the posts answered it, and why the best ones worked.
-- `story` holds those words (summary, delivered, worked), and the month's
-- strategy and the next month's as they were when it was written (plan,
-- next). Additive: reports without it stay as they are until finished.
alter table client_reports add column if not exists story jsonb not null default '{}'::jsonb
  check (jsonb_typeof(story) = 'object' and pg_column_size(story) < 100000);
grant insert (story), update (story) on client_reports to authenticated;
