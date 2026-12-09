-- Phase 206 — where a project's own column shows in a post's window.
--
-- Decided directly (9 Dec 2026): each column a project or its type adds
-- can be placed in the post's window: Brief's Details, Concept, Design or
-- Other Fields, the end of Production, or Content after Copy. Set on a
-- project type in Column Management, it reaches every project of that type
-- (decided directly), unless the column's been placed on the project
-- itself, which is this. Unset (null): the type's place, else where it went
-- before (a type's own in Details, the project's own in Other Fields).

alter table custom_columns add column if not exists modal_section text
  check (modal_section in ('details', 'concept', 'design', 'other', 'production', 'content'));

notify pgrst, 'reload schema';
