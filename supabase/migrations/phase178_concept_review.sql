-- Phase 178 — reviewing concepts (the second half of Phase 1c of the
-- concept generator brief): which Text on Image and caption option is
-- picked (decided directly: one of each is picked when added), the concept
-- as Frank wrote it once someone edits it (the brief: edits kept as a diff
-- against the generated version), and a regenerated concept's link to the
-- one it replaced, which is then kept but no longer shown.

alter table concepts add column if not exists picked_toi smallint not null default 0 check (picked_toi between 0 and 2);
alter table concepts add column if not exists picked_copy smallint not null default 0 check (picked_copy between 0 and 2);
-- The fields as generated, set on the first edit: { title, visual_concept, text_on_image, copy_options, approach_notes }.
alter table concepts add column if not exists original jsonb;
alter table concepts add column if not exists edited_at timestamptz;
alter table concepts add column if not exists regenerated_from uuid references concepts (id) on delete set null;
alter table concepts add column if not exists replaced_at timestamptz;
alter table concepts add column if not exists added_at timestamptz;
alter table concepts add constraint concepts_tags_check check (cardinality(tags) <= 12);
alter table concepts add constraint concepts_note_check check (note is null or length(note) <= 2000);
