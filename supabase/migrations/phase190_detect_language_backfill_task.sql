-- Phase 190 — filling in the language of the posts there were before
-- detection (decided directly, 2 Dec 2026: a one-off, not counted towards
-- any workspace's monthly AI limit, but logged so its cost shows). Its
-- requests are their own task.

alter table ai_usage_events drop constraint if exists ai_usage_events_task_check;
alter table ai_usage_events add constraint ai_usage_events_task_check check (task = any (array[
  'copy_chat', 'design_direction', 'proofread', 'check', 'check_creative', 'check_design', 'wiifm_note',
  'voice_post', 'strategy_overview', 'classify_comment', 'ask_frank', 'check_vo', 'month_review',
  'concept_plan', 'concept_write', 'concept_critic', 'detect_language', 'detect_language_backfill'
]));
