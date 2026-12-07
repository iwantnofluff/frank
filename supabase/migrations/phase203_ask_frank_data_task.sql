-- Phase 203 — Ask Frank about the workspace's data (decided directly,
-- 7 Dec 2026): a team member's question about their clients, projects and
-- posts, answered on the workspace's own model from what they can see, and
-- counted towards the monthly limit (Help questions stay free). Its
-- requests are their own task.

alter table ai_usage_events drop constraint if exists ai_usage_events_task_check;
alter table ai_usage_events add constraint ai_usage_events_task_check check (task = any (array[
  'copy_chat', 'design_direction', 'proofread', 'check', 'check_creative', 'check_design', 'wiifm_note',
  'voice_post', 'strategy_overview', 'classify_comment', 'ask_frank', 'check_vo', 'month_review',
  'concept_plan', 'concept_write', 'concept_critic', 'detect_language', 'detect_language_backfill',
  'tidy_comment', 'ask_frank_data'
]));
