-- Phase 220 — how wide a workspace's Board columns are (decided directly,
-- 13 Dec 2026): in Settings → General → Preferences, Compact (the 240px
-- the columns were), Default (a little wider, the new standard) or
-- Comfortable (wider again), for everyone in the workspace. Owners and
-- Admins change it (agency_settings' phase7 policies).

alter table agency_settings
  add column if not exists board_width text not null default 'default'
    check (board_width in ('compact', 'default', 'comfortable'));

notify pgrst, 'reload schema';
