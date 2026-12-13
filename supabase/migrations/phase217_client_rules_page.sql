-- Phase 217 — a client's Rules, a Knowledge page of their own (decided
-- directly, 13 Dec 2026): above Discovery, named Rules (was Client Rules,
-- the protected_terms section), in three sections:
--   rules_language  Language: spelling, grammar and punctuation
--   rules_copy      Copy (Do's and Don'ts)
--   rules_creative  Creative (Do's and Don'ts)
-- Frank reads all three wherever it read Client Rules.
--
-- Every Client Rules note moves, by its title (decided directly): grammar
-- and punctuation to Language; Creative, Video and Layout to Creative;
-- everything else (Copy Do's and Don'ts, Copy Principles, Basic Ground
-- Rules, General) to Copy. Titles are kept: drafting reads notes by title,
-- and "Copy Do's" says what "Do's" alone wouldn't.
--
-- New clients start with Spelling, Grammar and Punctuation, Copy Do's,
-- Copy Don'ts, Creative Do's and Creative Don'ts, each Pending. Existing
-- clients get the Language note unless they already have one there.

update knowledge_entries
set section = case
  when title ~* '(grammar|punctuation|spelling)' then 'rules_language'
  when title ~* '^\s*(creative|video|layout)' then 'rules_creative'
  else 'rules_copy'
end
where section = 'protected_terms';

create or replace function default_client_notes()
returns table (section text, title text, pos int)
language sql immutable set search_path = public, extensions as $$
  values
    ('rules_language', 'Spelling, Grammar and Punctuation', 1),
    ('rules_copy', 'Copy Do''s', 2),
    ('rules_copy', 'Copy Don''ts', 3),
    ('rules_creative', 'Creative Do''s', 4),
    ('rules_creative', 'Creative Don''ts', 5),
    ('audience', 'Primary TG', 1),
    ('audience', 'Secondary TG', 2);
$$;

-- "Copy Dos", where it's the client's only Copy Do's note, spelt as the
-- rest, so the starter note isn't added beside it.
update knowledge_entries k
set title = 'Copy Do''s'
where k.section = 'rules_copy' and k.title = 'Copy Dos'
  and not exists (select 1 from knowledge_entries o where o.client_id = k.client_id and o.section = 'rules_copy' and o.title = 'Copy Do''s');

-- Existing clients: the Language note, for those with none yet in Language
-- (those whose grammar and punctuation notes moved there keep just theirs).
insert into knowledge_entries (agency_id, client_id, section, kind, title, body, created_at)
select c.agency_id, c.id, 'rules_language', 'text', 'Spelling, Grammar and Punctuation', 'Pending', now()
from clients c
where not c.is_sample
  and not exists (select 1 from knowledge_entries k where k.client_id = c.id and k.section = 'rules_language');
