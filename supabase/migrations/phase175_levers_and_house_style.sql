-- Phase 175 — the concept generator's lever library and house style
-- (Phase 1b of its build brief, supplied directly, 29 Nov 2026).
--
-- 1. framework_levers: the psychology levers a concept is built on, platform
--    wide (not per workspace), each tagged with its framework. Read by any
--    workspace's team; changed only by platform admins, through Frank
--    Admin's routes (service role), so there's no write policy. Seeded with
--    Cialdini's six principles; the behavioural biases reference and
--    Ca$hvertising are added from No Fluff's guides later (decided directly).
--    A lever is switched off rather than deleted, so concepts tagged with it
--    keep their tag.
--
-- 2. agency_settings.house_style: the workspace's house style, under each
--    brand's own voice. Null until an Admin edits it: the platform default
--    (lib/house-style.ts) applies.

create table framework_levers (
  id uuid primary key default gen_random_uuid(),
  framework text not null check (framework in ('cialdini', 'biases', 'cashvertising')),
  name text not null check (length(trim(name)) between 1 and 120),
  definition text not null check (length(trim(definition)) between 1 and 2000),
  applications text,
  examples text,
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (framework, name)
);

alter table framework_levers enable row level security;
-- Anyone on a workspace's team reads it (clients never use the generator).
create policy framework_levers_select on framework_levers
  for select to authenticated using (
    exists (select 1 from memberships m where m.user_id = auth.uid() and m.client_id is null and m.removed_at is null)
  );

insert into framework_levers (framework, name, definition, applications, examples, position) values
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
   '"Only 20 places in the monsoon batch"; a festive edition.', 6);

alter table agency_settings add column if not exists house_style text
  check (house_style is null or length(house_style) <= 4000);
