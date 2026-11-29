-- Phase 177 — each workspace's own levers (decided directly, 29 Nov 2026:
-- what shapes the concepts Frank writes is the agency's to control, as House
-- Style and Proofreading are, not Frank Admin's).
--
-- framework_levers (phase175) was one platform-wide list. Now every lever
-- belongs to a workspace: each existing one gets its own copy of the six
-- Cialdini principles, a new one gets them as it's made, and the platform's
-- rows go. Owners and Admins add, edit and switch levers off in Workspace
-- Settings → Knowledge → Levers; the team reads them; never a client. Still
-- switched off rather than deleted, so a concept keeps its tag.

alter table framework_levers add column if not exists agency_id uuid references agencies (id) on delete cascade;
alter table framework_levers drop constraint if exists framework_levers_framework_name_key;

create or replace function seed_agency_levers(p_agency_id uuid)
returns void
language sql security definer set search_path = public, extensions as $$
  insert into framework_levers (agency_id, framework, name, definition, applications, examples, position)
  select p_agency_id, framework, name, definition, applications, examples, position
  from (values
    ('cialdini', 'Reciprocity',
     'People feel obliged to return a favour. Giving something of value first makes them more willing to give back.',
     'Free guides, samples, useful tips or tools offered before any ask.',
     'A free recipe card with the product; a checklist that solves a real problem.', 1),
    ('cialdini', 'Commitment and Consistency',
     'Once people commit to something, even in a small way, they tend to act in line with it.',
     'Small first steps, pledges, quizzes and challenges that lead to a bigger action.',
     'A 7-day challenge; "Tell us your goal" before showing the plan.', 2),
    ('cialdini', 'Social Proof',
     'People look to what others like them are doing when they are unsure what to do.',
     'Reviews, testimonials, numbers of customers, user-generated content, "most popular" labels.',
     'A customer''s own words on the post; "Chosen by 2,000 Mumbai parents" (only with a source).', 3),
    ('cialdini', 'Authority',
     'People follow the lead of credible experts and trusted sources.',
     'Expert voices, credentials, certifications, awards and research, shown plainly.',
     'A coach explaining the technique; the certification on pack.', 4),
    ('cialdini', 'Liking',
     'People say yes to those they like: who are similar to them, who compliment them, or who share their goals.',
     'Relatable faces and stories, behind the scenes, a brand that sounds like its audience.',
     'The founder''s story; staff introducing themselves.', 5),
    ('cialdini', 'Scarcity',
     'People want more of what is rare, running out, or available only for a short time.',
     'Limited editions, limited places, deadlines, seasonal items. Only when it''s true.',
     '"Only 20 places in the monsoon batch"; a festive edition.', 6)
  ) as seed(framework, name, definition, applications, examples, position)
  where not exists (select 1 from framework_levers l where l.agency_id = p_agency_id and l.framework = seed.framework and l.name = seed.name);
$$;
revoke all on function seed_agency_levers(uuid) from public, anon, authenticated;

-- Every existing workspace, then the platform's rows go.
select seed_agency_levers(id) from agencies;
delete from framework_levers where agency_id is null;
alter table framework_levers alter column agency_id set not null;
alter table framework_levers add constraint framework_levers_agency_framework_name_key unique (agency_id, framework, name);
create index if not exists framework_levers_agency_idx on framework_levers (agency_id, framework, position);

-- A new workspace starts with them.
create or replace function agencies_seed_levers()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
begin
  perform seed_agency_levers(new.id);
  return new;
end;
$$;
drop trigger if exists agencies_seed_levers on agencies;
create trigger agencies_seed_levers after insert on agencies
  for each row execute function agencies_seed_levers();

create trigger zz_read_only_guard before insert or update or delete on framework_levers
  for each row execute function block_writes_when_read_only();

drop policy if exists framework_levers_select on framework_levers;
create policy framework_levers_select on framework_levers
  for select using (is_agency_staff(agency_id));
create policy framework_levers_insert on framework_levers
  for insert with check (is_agency_admin(agency_id));
create policy framework_levers_update on framework_levers
  for update using (is_agency_admin(agency_id)) with check (is_agency_admin(agency_id));
