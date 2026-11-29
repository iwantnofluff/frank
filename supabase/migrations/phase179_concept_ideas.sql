-- Phase 179 — ideas before concepts (decided directly, 29 Nov 2026).
--
-- Suggest now gives short ideas first (the plan: day, format, chain and a
-- one-line idea), each OK'd, held or dismissed; only the OK'd are written up
-- into full concepts (Write Up OK'd, in batches), and More Ideas fills the
-- places of dismissed ones. A concept's state says where it is. Those made
-- before this were written in full, so they stay "written".

alter table concepts add column if not exists state text not null default 'written'
  check (state in ('idea', 'ok', 'held', 'dismissed', 'written'));
create index if not exists concepts_request_state_idx on concepts (request_id, state);
