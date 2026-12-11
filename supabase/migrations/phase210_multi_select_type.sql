-- Phase 210 — Multiple Choice, a project field's type.
--
-- Decided directly (11 Dec 2026): a field whose options can be ticked
-- several at once (Paid Campaign's Principles), its value the list ticked
-- in creatives.cx. Its own migration: a value added to an enum can't be
-- used in the transaction that adds it (phase211 uses it).

alter type custom_column_type add value if not exists 'multi_select';
