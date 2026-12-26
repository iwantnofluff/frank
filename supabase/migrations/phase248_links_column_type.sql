-- Phase 248 — a Links column type (direct instruction, 26 Dec 2026): any
-- number of links, kept as a list, as a post's references are. On its own,
-- as a new type can't be used in the transaction that adds it.
alter type custom_column_type add value if not exists 'links';
