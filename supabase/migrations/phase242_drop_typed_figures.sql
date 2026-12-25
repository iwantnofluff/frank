-- Phase 242 — no figures typed in on a client's Report.
--
-- Decided directly (25 Dec 2026): a post's figures come from Instagram
-- alone. Run after the code that reads the column (1.170.0) is replaced.
-- Refuses if anything has been typed.
do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'post_results' and column_name = 'typed') then
    return;
  end if;
  if exists (select 1 from post_results where typed <> '{}'::jsonb) then
    raise exception 'post_results has typed figures in it';
  end if;
  alter table post_results drop column typed;
end $$;
