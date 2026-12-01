-- Phase 185 — whether a post was found live on Instagram, for its Feed
-- tile (decided directly, 1 Dec 2026: a post at Live whose date is ahead
-- reads "Scheduled", one found on Instagram "Live", and with the client's
-- Instagram connected, Frank's tile gives way to the real post only once
-- it's found, not on its date alone).
--
-- post_live_dates is the team's only (phase98), but a client sees the
-- Feed too. This tells anyone who can see a post only how it went live:
-- 'instagram' (found there) or 'manual' (set Live by hand), nothing else
-- of the row (no dates, no link). Posts the caller can't see return
-- nothing.

create or replace function post_live_sources(p_creative_ids uuid[])
returns table (creative_id uuid, source text)
language sql stable security definer set search_path = public, extensions as $$
  select d.creative_id, d.source
  from post_live_dates d
  where d.creative_id = any(p_creative_ids)
    and d.creative_id in (select my_visible_creative_ids());
$$;

revoke execute on function post_live_sources(uuid[]) from public, anon;
grant execute on function post_live_sources(uuid[]) to authenticated;
