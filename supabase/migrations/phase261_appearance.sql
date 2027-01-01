-- Phase 261 - light or dark, each person's own choice.
--
-- Decided directly (1 Jan 2027): Light, Dark, or whichever their computer
-- or phone is set to, picked in My Profile's Preferences beside Size
-- (phase260) and kept on the person. Everyone starts on Light, so nothing
-- changes until they change it. Saved and read under users' existing
-- policies.

alter table users add column if not exists appearance text not null default 'light'
  check (appearance in ('light', 'dark', 'system'));

notify pgrst, 'reload schema';
