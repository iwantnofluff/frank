-- Phase 226 — a new ad starts with one caption and one headline (decided
-- directly, 17 Dec 2026), more added in its Brief as needed; phase224
-- started every post at 3 and 5. Posts already made keep theirs. And a
-- duplicated post keeps its numbers, as it keeps the rest of its brief
-- (phase187's duplicate_creatives, unchanged otherwise).

alter table creatives alter column caption_count set default 1;
alter table creatives alter column headline_count set default 1;

create or replace function duplicate_creatives(p_creative_ids uuid[])
returns uuid[]
language plpgsql
security invoker
set search_path = public, extensions
as $$
declare
  r creatives%rowtype;
  v_ids uuid[] := '{}';
  v_id uuid;
  v_position int;
begin
  for r in
    select * from creatives where id = any(p_creative_ids) order by project_id, position
  loop
    -- After every post in its project, so it lists straight after the
    -- original on the same day and time.
    select coalesce(max(position), -1) + 1 into v_position from creatives where project_id = r.project_id;
    insert into creatives (
      project_id, name, format, formats, platforms, destination, stage, exception, status_id,
      lead_user_id, team_user_ids, concept, reference_url, reference_urls, approach_notes, slide_notes,
      scheduled_at, added_on, due_on, publish_on, slide_count, sizes, cx, language, caption_count, headline_count, position, created_by
    ) values (
      r.project_id, r.name || ' (Copy)', r.format, r.formats, r.platforms, r.destination, r.stage, r.exception, r.status_id,
      r.lead_user_id, r.team_user_ids, r.concept, r.reference_url, r.reference_urls, r.approach_notes, r.slide_notes,
      r.scheduled_at, r.added_on, r.due_on, r.publish_on, r.slide_count, r.sizes, coalesce(r.cx, '{}'::jsonb), r.language, r.caption_count, r.headline_count, v_position, auth.uid()
    )
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  if coalesce(array_length(v_ids, 1), 0) <> coalesce(array_length(p_creative_ids, 1), 0) then
    raise exception 'Some of those posts couldn''t be duplicated';
  end if;
  return v_ids;
end;
$$;

revoke execute on function duplicate_creatives(uuid[]) from public, anon;
grant execute on function duplicate_creatives(uuid[]) to authenticated;
