-- Phase 188 — a post's language detected from its copy (decided directly,
-- 2 Dec 2026: Frank's AI, as it alone tells Hinglish from English; one
-- small request a post, counted towards the workspace's monthly limit).
-- Its requests are logged as their own task.

alter table ai_usage_events drop constraint if exists ai_usage_events_task_check;
alter table ai_usage_events add constraint ai_usage_events_task_check check (task = any (array[
  'copy_chat', 'design_direction', 'proofread', 'check', 'check_creative', 'check_design', 'wiifm_note',
  'voice_post', 'strategy_overview', 'classify_comment', 'ask_frank', 'check_vo', 'month_review',
  'concept_plan', 'concept_write', 'concept_critic', 'detect_language'
]));
