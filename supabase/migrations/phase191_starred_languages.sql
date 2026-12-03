-- phase191: a client's starred languages (direct instruction, 3 Dec 2026):
-- shown first in every language list on its projects, the rest A to Z.
-- Per client, changed by anyone on the team who has the client
-- (clients_update, staff_visible_client_ids); English starred to begin
-- with, so nothing moves until someone changes it. Kept to the same list as
-- creatives.language (phase187, lib/languages.ts).

alter table clients
  add column starred_languages text[] not null default array['English']::text[];

alter table clients
  add constraint clients_starred_languages_check check (
    starred_languages <@ array[
      'English', 'Bulgarian', 'Croatian', 'Czech', 'Danish', 'Dutch', 'Estonian',
      'Finnish', 'French', 'German', 'Greek', 'Hindi', 'Hinglish', 'Hungarian',
      'Irish', 'Italian', 'Latvian', 'Lithuanian', 'Maltese', 'Polish',
      'Portuguese', 'Romanian', 'Slovak', 'Slovenian', 'Spanish', 'Swedish'
    ]::text[]
  );
