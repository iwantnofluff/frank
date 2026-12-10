-- Phase 207 — AI request top-ups.
--
-- Decided directly (10 Dec 2026): a workspace on a paid plan can buy packs
-- of AI requests (100 for $29, 500 for $119, 1,000 for $219) through Paddle,
-- one-off. A pack's requests are used once the plan's monthly allowance is
-- spent, the soonest-expiring pack first; they carry over month to month
-- and expire 12 months after buying, kept through plan changes, not
-- refunded. And an Ask Frank question about the workspace's data counts as
-- 2 requests once it has more than 500 posts (decided directly): each
-- request now has a weight.

-- 1 or 2: what a request counts for against the allowance and packs. And
-- how much of that came from top-up credits, so Frank Admin can set what
-- top-up requests cost against what was paid.
alter table ai_usage_events add column if not exists weight smallint not null default 1 check (weight in (1, 2));
alter table ai_usage_events add column if not exists from_credits smallint not null default 0 check (from_credits between 0 and weight);

create table ai_credit_packs (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies (id) on delete cascade,
  requests int not null check (requests > 0),
  used int not null default 0 check (used >= 0 and used <= requests),
  -- What was paid before tax, in the currency's smallest unit, for Frank
  -- Admin.
  paid_cents int,
  currency text,
  -- One pack per Paddle payment, however often its notification comes.
  paddle_transaction_id text not null unique,
  bought_by uuid references users (id) on delete set null,
  bought_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index ai_credit_packs_agency on ai_credit_packs (agency_id, expires_at);

-- Read by the workspace's team; written only by the server (the payment
-- notification adds them, use_ai_credits spends them).
alter table ai_credit_packs enable row level security;
create policy ai_credit_packs_select on ai_credit_packs
  for select using (is_agency_staff(agency_id));

-- What a workspace has used this month (requests by weight, Ask Frank's
-- help questions and the one-off language fill not counted), its monthly
-- allowance, and its top-up credits left. For its own people, or the
-- server.
create or replace function ai_allowance_status(p_agency uuid)
returns table (used int, allowance int, credits int)
language plpgsql
security definer
set search_path = public, extensions
as $$
begin
  if auth.role() is distinct from 'service_role' and p_agency not in (select current_agency_ids()) then
    raise exception 'Not a member of this workspace' using errcode = '42501';
  end if;
  return query
  select
    coalesce((
      select sum(e.weight)::int from ai_usage_events e
      where e.agency_id = p_agency
        and e.created_at >= date_trunc('month', now() at time zone 'utc') at time zone 'utc'
        and (e.task is null or e.task not in ('ask_frank', 'detect_language_backfill'))
    ), 0),
    (select a.ai_monthly_request_cap from agencies a where a.id = p_agency),
    coalesce((
      select sum(p.requests - p.used)::int from ai_credit_packs p
      where p.agency_id = p_agency and p.expires_at > now()
    ), 0);
end;
$$;

-- Spends n top-up credits, the soonest-expiring pack first, all or none:
-- false when there aren't n left. Locked, so two requests at once can't
-- spend the same credit.
create or replace function use_ai_credits(p_agency uuid, p_n int)
returns boolean
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  left_to_take int := p_n;
  pack record;
begin
  if auth.role() is distinct from 'service_role' and p_agency not in (select current_agency_ids()) then
    raise exception 'Not a member of this workspace' using errcode = '42501';
  end if;
  if p_n is null or p_n <= 0 then
    return true;
  end if;
  perform 1 from ai_credit_packs where agency_id = p_agency and expires_at > now() for update;
  if coalesce((select sum(requests - used) from ai_credit_packs where agency_id = p_agency and expires_at > now()), 0) < p_n then
    return false;
  end if;
  for pack in
    select id, requests - used as remaining from ai_credit_packs
    where agency_id = p_agency and expires_at > now() and used < requests
    order by expires_at, bought_at
  loop
    exit when left_to_take = 0;
    update ai_credit_packs set used = used + least(pack.remaining, left_to_take) where id = pack.id;
    left_to_take := left_to_take - least(pack.remaining, left_to_take);
  end loop;
  return true;
end;
$$;

revoke execute on function ai_allowance_status(uuid) from public, anon;
revoke execute on function use_ai_credits(uuid, int) from public, anon;
grant execute on function ai_allowance_status(uuid) to authenticated, service_role;
grant execute on function use_ai_credits(uuid, int) to authenticated, service_role;

notify pgrst, 'reload schema';
