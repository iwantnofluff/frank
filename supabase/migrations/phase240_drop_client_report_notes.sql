-- Phase 240 — the Report's typed notes go.
--
-- Decided directly (25 Dec 2026): what was wanted for a call is what Frank
-- finds in the period (Insights, phase239), not a box to type in. Nothing
-- had been typed on live. Refuses if anything has been since. Its stamp
-- function stays: phase239's tables use it.
do $$
begin
  if to_regclass('public.client_report_notes') is null then return; end if;
  if exists (select 1 from client_report_notes where btrim(body) <> '') then
    raise exception 'client_report_notes has words in it';
  end if;
  drop table client_report_notes;
end $$;
