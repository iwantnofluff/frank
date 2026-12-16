-- Phase 222 — approving a post on the client's behalf (direct instruction,
-- 16 Dec 2026): someone on the team with "On behalf of <client>" ticked,
-- the client having approved on the phone, WhatsApp, email or in a
-- meeting. The post is approved as before, in the team member's name, and
-- its comment is the client's, "Client Approved", logged by them, with
-- where the client said it (as phase149's comments for the client), so it
-- shows as "<Client> · via <name>" and counts as the client's.
-- Otherwise unchanged from phase171.

drop function if exists approve_post(uuid);

create or replace function approve_post(p_creative_id uuid, p_for_client boolean default false, p_client_source text default null)
returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare
  c creatives;
  v_staff boolean;
  v_body text;
  v_comment uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in to approve a post';
  end if;
  select * into c from creatives where id = p_creative_id for update;
  if not found then
    raise exception 'This post no longer exists';
  end if;
  v_staff := can_see_creative_as_staff(c.id);
  -- The team who can see it, or the post's client's people.
  if not v_staff and not exists (select 1 from my_client_creative_ids() id where id = c.id) then
    raise exception 'You can''t approve this post';
  end if;
  -- Only the team approves for the client: the client's own people are
  -- the client already.
  if p_for_client and not v_staff then
    raise exception 'Only the team can approve for the client';
  end if;
  if c.archived_at is not null then
    raise exception 'This post is archived';
  end if;
  if c.stage <> 4 then
    raise exception 'This post isn''t waiting on the client''s review';
  end if;
  -- The client's Preferences say the agency approves: not the client's
  -- own people, as on a review link.
  if not v_staff and exists (
    select 1 from client_preferences cp
    join projects p on p.client_id = cp.client_id
    where p.id = c.project_id and not cp.client_can_approve
  ) then
    raise exception 'Your agency approves posts for you';
  end if;

  update creatives
  set stage = 5,
      exception = null,
      approved_at = now(),
      approved_by_name = (select name from users where id = auth.uid()),
      approved_by_email = (select email from users where id = auth.uid())
  where id = c.id;

  v_body := case when v_staff and not p_for_client then 'Approved' else 'Client Approved' end;
  insert into comments (creative_id, author_id, body, visibility, for_client, client_source)
  values (c.id, auth.uid(), v_body, 'public', p_for_client, case when p_for_client then nullif(p_client_source, '') end)
  returning id into v_comment;

  return jsonb_build_object('stage', 5, 'comment_id', v_comment, 'body', v_body);
end;
$$;

revoke all on function approve_post(uuid, boolean, text) from public, anon;
grant execute on function approve_post(uuid, boolean, text) to authenticated;
