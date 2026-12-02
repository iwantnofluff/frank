-- Phase 187 — a post's language, and duplicating posts (decided directly,
-- 2 Dec 2026).
--
-- Language: one per post (decided directly), from the official EU
-- languages, Hindi and Hinglish (lib/languages.ts keeps the same list);
-- none until someone picks one, existing posts included.
--
-- Duplicate: a post copied, as many at once as are ticked, each named
-- "<name> (Copy)" and keeping the original's status (decided directly:
-- "same as copied post"), formats, slides, sizes, dates, team, brief
-- (concept, notes, references), language and the project's own columns.
-- Nothing made for it is copied (decided directly): no artwork, thumbnail,
-- caption or other copy, Text on Image, VO, comments, approval or live
-- date. Run as the person duplicating (security invoker), so the posts'
-- own rules decide: the team, on posts they can see; never a client.

alter table creatives add column if not exists language text;
alter table creatives drop constraint if exists creatives_language_check;
alter table creatives add constraint creatives_language_check check (language is null or language in ('English', 'Bulgarian', 'Croatian', 'Czech', 'Danish', 'Dutch', 'Estonian', 'Finnish', 'French', 'German', 'Greek', 'Hindi', 'Hinglish', 'Hungarian', 'Irish', 'Italian', 'Latvian', 'Lithuanian', 'Maltese', 'Polish', 'Portuguese', 'Romanian', 'Slovak', 'Slovenian', 'Spanish', 'Swedish'));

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
      scheduled_at, added_on, due_on, publish_on, slide_count, sizes, cx, language, position, created_by
    ) values (
      r.project_id, r.name || ' (Copy)', r.format, r.formats, r.platforms, r.destination, r.stage, r.exception, r.status_id,
      r.lead_user_id, r.team_user_ids, r.concept, r.reference_url, r.reference_urls, r.approach_notes, r.slide_notes,
      r.scheduled_at, r.added_on, r.due_on, r.publish_on, r.slide_count, r.sizes, coalesce(r.cx, '{}'::jsonb), r.language, v_position, auth.uid()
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
