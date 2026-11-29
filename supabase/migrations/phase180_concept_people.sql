-- Phase 180 — who did what on a concept (decided directly, 29 Nov 2026:
-- concepts stay shared by the team on the planner, and say who asked, who
-- last decided on each, who edited it and who added it to the planner).
-- The request already keeps who asked (created_by).

alter table concepts add column if not exists decided_by uuid references users (id) on delete set null;
alter table concepts add column if not exists edited_by uuid references users (id) on delete set null;
alter table concepts add column if not exists added_by uuid references users (id) on delete set null;
