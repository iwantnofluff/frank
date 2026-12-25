-- Phase 244 — a post's analysis is kept on its month's report (phase243).
--
-- Run after the code that reads post_results (1.170.1) is replaced. Refuses
-- if an analysis there isn't on a saved report too.
do $$
begin
  if to_regclass('public.post_results') is null then return; end if;
  if exists (
    select 1 from post_results p
    where btrim(p.analysis) <> ''
      and not exists (select 1 from client_reports r where r.analyses ->> p.creative_id::text = p.analysis)
  ) then
    raise exception 'post_results has an analysis that no saved report has';
  end if;
  drop table post_results;
end $$;
