-- Phase 204 — Ask Frank's conversations, kept (decided directly, 7 Dec
-- 2026): each person's own, on their account so a phone and a computer
-- share them, until they delete them. Started new, reopened, renamed and
-- deleted. Readable by their owner alone: not the workspace's Owners or
-- Admins, not their teammates.

create table ask_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references users (id) on delete cascade,
  agency_id uuid not null references agencies (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ask_conversations_user on ask_conversations (user_id, agency_id, updated_at desc);

-- A question and Frank's answer, in order. Counted: a data answer that
-- used one of the workspace's AI requests (phase203).
create table ask_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ask_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'frank')),
  body text not null,
  counted boolean not null default false,
  created_at timestamptz not null default now()
);
create index ask_messages_conversation on ask_messages (conversation_id, created_at);

-- Yours alone, in a workspace you're in.
alter table ask_conversations enable row level security;
create policy ask_conversations_select on ask_conversations
  for select using (user_id = auth.uid());
create policy ask_conversations_insert on ask_conversations
  for insert with check (user_id = auth.uid() and agency_id in (select current_agency_ids()));
create policy ask_conversations_update on ask_conversations
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy ask_conversations_delete on ask_conversations
  for delete using (user_id = auth.uid());

alter table ask_messages enable row level security;
create policy ask_messages_select on ask_messages
  for select using (conversation_id in (select id from ask_conversations where user_id = auth.uid()));
create policy ask_messages_insert on ask_messages
  for insert with check (conversation_id in (select id from ask_conversations where user_id = auth.uid()));

-- A conversation can't be moved to someone else or another workspace.
create or replace function ask_conversations_guard()
returns trigger
language plpgsql
set search_path = public, extensions
as $$
begin
  if new.user_id is distinct from old.user_id or new.agency_id is distinct from old.agency_id then
    raise exception 'A conversation stays with its owner' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger ask_conversations_guard
  before update on ask_conversations
  for each row execute function ask_conversations_guard();

notify pgrst, 'reload schema';
