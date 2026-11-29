-- Phase 176 — the concept generator (Phase 1c of its build brief, supplied
-- directly; decided directly: the team are all Users who may generate and
-- add, a concept's options are picked from when it's added, every AI call
-- counts towards the limit, Agency and Enterprise only).
--
-- concept_requests: what someone asked for: how many, for a month or a
-- date, which platforms, an optional rough idea, and the Content Planner
-- they're meant for. concepts: what Frank suggested for each, with the chain
-- it was built through (feature, WIIFM, bucket, levers, funnel stage, date
-- hook, claims and their Proof Bank source) and the critic's verdict, kept
-- whether chosen or not (the client's concept history). The team who can
-- see the client read and write them; a client never does.

create table concept_requests (
  id uuid primary key default gen_random_uuid(),
  agency_id uuid not null references agencies (id) on delete cascade,
  client_id uuid not null references clients (id) on delete cascade,
  project_id uuid references projects (id) on delete set null,
  -- A month (YYYY-MM-01) or one date.
  month date check (month is null or extract(day from month) = 1),
  on_date date,
  quantity int not null check (quantity between 1 and 31),
  platforms text[] not null default '{}',
  idea text check (idea is null or length(idea) <= 2000),
  -- The dates Frank considered and why, from the planning step.
  dates jsonb not null default '[]',
  created_by uuid references users (id) on delete set null,
  created_at timestamptz not null default now(),
  check ((month is null) <> (on_date is null))
);

create table concepts (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references concept_requests (id) on delete cascade,
  agency_id uuid not null references agencies (id) on delete cascade,
  client_id uuid not null references clients (id) on delete cascade,
  position int not null default 0,
  slot_date date,
  slot_time text,
  platform text,
  format text,
  title text not null,
  visual_concept text,
  text_on_image text[] not null default '{}',
  copy_options text[] not null default '{}',
  approach_notes text,
  -- { feature, wiifm, bucket, levers: [names], funnel, dateHook, claims: [{ claim, source }] }
  chain jsonb not null default '{}',
  -- { score, verdict, reasoning, notes: {...}, flags: [] }
  critic jsonb not null default '{}',
  -- 1 up, -1 down, null not rated; tags and a note (the second half of 1c).
  rating smallint check (rating is null or rating in (-1, 1)),
  tags text[] not null default '{}',
  note text,
  -- Added to Frank: the post it became.
  creative_id uuid references creatives (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index concepts_request_idx on concepts (request_id, position);
create index concept_requests_client_idx on concept_requests (client_id, created_at desc);

-- The client's agency, never what's sent.
create or replace function concept_set_agency_id()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  select agency_id into strict new.agency_id from clients where id = new.client_id;
  return new;
end;
$$;
create trigger concept_requests_set_agency_id before insert or update of client_id on concept_requests
  for each row execute function concept_set_agency_id();
create trigger concepts_set_agency_id before insert or update of client_id on concepts
  for each row execute function concept_set_agency_id();
create trigger zz_read_only_guard before insert or update or delete on concept_requests
  for each row execute function block_writes_when_read_only();
create trigger zz_read_only_guard before insert or update or delete on concepts
  for each row execute function block_writes_when_read_only();

alter table concept_requests enable row level security;
alter table concepts enable row level security;
create policy concept_requests_select on concept_requests for select
  using (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)));
create policy concept_requests_insert on concept_requests for insert
  with check (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)));
create policy concepts_select on concepts for select
  using (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)));
create policy concepts_insert on concepts for insert
  with check (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)));
create policy concepts_update on concepts for update
  using (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)))
  with check (is_agency_staff(agency_id) and client_id in (select visible_client_ids(agency_id)));

-- Each step its own AI task, every call counted (decided directly).
alter table ai_usage_events drop constraint if exists ai_usage_events_task_check;
alter table ai_usage_events add constraint ai_usage_events_task_check check (task = any (array[
  'copy_chat', 'design_direction', 'proofread', 'check', 'check_creative', 'check_design',
  'wiifm_note', 'voice_post', 'strategy_overview', 'classify_comment', 'ask_frank', 'check_vo',
  'month_review', 'concept_plan', 'concept_write', 'concept_critic'
]));

notify pgrst, 'reload schema';
