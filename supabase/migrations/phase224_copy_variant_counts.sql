-- Phase 224 — how many captions and headlines a Meta ad has, chosen per ad
-- in its Brief (decided directly, 17 Dec 2026): 3 and 5 to start, as every
-- ad has had (phase209's Caption A–C and Headline A–E), each from 1 to 10.
-- Its Content tab, the phone's Caption and Headline choice, review links,
-- Frank's checks and the table follow them. The words stay in the copy
-- version's fields as before: primary, primary_b… and headline,
-- headline_b…, now up to _j.
--
-- In their place, columns the team had added by hand for more (Caption D,
-- E, F and Headline F on one Bahlko planner, 16 Dec 2026), never written
-- in: removed only while still empty.

alter table creatives add column if not exists caption_count smallint not null default 3;
alter table creatives add column if not exists headline_count smallint not null default 5;
alter table creatives drop constraint if exists creatives_caption_count_check;
alter table creatives add constraint creatives_caption_count_check check (caption_count between 1 and 10);
alter table creatives drop constraint if exists creatives_headline_count_check;
alter table creatives add constraint creatives_headline_count_check check (headline_count between 1 and 10);

delete from custom_columns cc
where cc.label ~* '^(caption [d-j]|headline [f-j])$'
  and cc.project_id in (select id from projects where type = 'Paid Campaign')
  and not exists (
    select 1 from creatives c
    where c.project_id = cc.project_id and coalesce(btrim(c.cx ->> cc.key), '') <> ''
  );
