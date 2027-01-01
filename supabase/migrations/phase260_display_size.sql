-- Phase 260 - how large Frank is, each person's own choice.
--
-- Decided directly (1 Jan 2027): Compact (as Frank has always been),
-- Standard and Comfortable, picked in My Profile's Preferences and kept on
-- the person, so it follows them to any computer. Everyone starts on
-- Compact, so nothing changes until they change it. Their own row, saved
-- and read under users' existing policies.

alter table users add column if not exists display_size text not null default 'compact'
  check (display_size in ('compact', 'standard', 'comfortable'));

notify pgrst, 'reload schema';
