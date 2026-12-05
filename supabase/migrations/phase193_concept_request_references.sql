-- Something to build on (decided directly, 5 Dec 2026): a request to the
-- concept generator can carry up to 5 uploaded images or PDFs, which Frank
-- looks at when planning, with the client's Knowledge files. In the same
-- call it writes a short note of what they show and what matters in them;
-- the note, not the files, goes to every later step (Write Up, More Ideas,
-- Regenerate), so the files are paid for once.
--
-- The uploads are assets rows (the team reads them; a client reads no
-- concept request), listed here in the order given. Deleting a request
-- deletes them, through app/api/concepts/delete-request (assets and their
-- files have no delete rule of their own).

alter table concept_requests
  add column if not exists reference_note text,
  add column if not exists reference_asset_ids uuid[] not null default '{}';

alter table concept_requests drop constraint if exists concept_requests_reference_note_check;
alter table concept_requests
  add constraint concept_requests_reference_note_check check (reference_note is null or length(reference_note) <= 4000);

alter table concept_requests drop constraint if exists concept_requests_reference_assets_check;
alter table concept_requests
  add constraint concept_requests_reference_assets_check check (cardinality(reference_asset_ids) <= 5);
