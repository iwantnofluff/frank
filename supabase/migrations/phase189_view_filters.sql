-- Phase 189 — a saved view keeps its filters (direct instruction, 2 Dec
-- 2026: changing the statuses, languages or platform shown is a change to
-- the view, to save as one, as its columns are). Kept as
-- { "statuses": [...], "languages": [...], "platform": "meta" }, each left
-- out when it's everything (all statuses, all languages, all platforms), so
-- an existing view, with none, shows everything as before.

alter table calendar_views add column if not exists filters jsonb not null default '{}'::jsonb;
