-- Phase 183 — the faster read rules again (reported directly, 1 Dec 2026:
-- live much slower as more people use it).
--
-- Measured read-only on live: reading a planner's production versions took
-- 490ms on average (5s at worst) over 2,746 calls, designer note versions
-- 306ms, final asset links 286ms; the database itself is small (30MB, 37
-- people) and idle. The tables added since phase105 (designer notes,
-- design directions, reference images, proofreads, production versions,
-- asset links, copy chats, thumbnails' insert) check each row with
-- can_see_creative_as_staff(creative_id), which works out the person's
-- visible projects again for every row: about 15ms a row, so a planner
-- with more posts is slower in step.
--
-- As phase105 did for the older tables, each rule now checks the row
-- against my_staff_creative_ids(), the same set (posts in the projects the
-- person sees as staff) worked out once per query. Who can see or change
-- what doesn't change: checked read-only on live before this was written,
-- for every active person and every table below, the old and new rules
-- give the same rows.

alter policy copy_chat_messages_insert on copy_chat_messages with check ((EXISTS ( SELECT 1
   FROM copy_chats ch
  WHERE ((ch.id = copy_chat_messages.chat_id) AND (ch.creative_id in (select my_staff_creative_ids()))))));
alter policy copy_chat_messages_select on copy_chat_messages using ((EXISTS ( SELECT 1
   FROM copy_chats ch
  WHERE ((ch.id = copy_chat_messages.chat_id) AND (ch.creative_id in (select my_staff_creative_ids()))))));
alter policy copy_chats_insert on copy_chats with check (((creative_id in (select my_staff_creative_ids())) AND (created_by = auth.uid())));
alter policy copy_chats_select on copy_chats using ((creative_id in (select my_staff_creative_ids())));
alter policy copy_chats_update on copy_chats using ((creative_id in (select my_staff_creative_ids())));
alter policy creative_asset_links_delete on creative_asset_links using ((creative_id in (select my_staff_creative_ids())));
alter policy creative_asset_links_insert on creative_asset_links with check ((creative_id in (select my_staff_creative_ids())));
alter policy creative_asset_links_select on creative_asset_links using ((creative_id in (select my_staff_creative_ids())));
alter policy creative_asset_links_update on creative_asset_links using ((creative_id in (select my_staff_creative_ids()))) with check ((creative_id in (select my_staff_creative_ids())));
alter policy design_directions_insert on design_directions with check (((creative_id in (select my_staff_creative_ids())) AND (created_by = auth.uid())));
alter policy design_directions_select on design_directions using ((creative_id in (select my_staff_creative_ids())));
alter policy design_directions_update on design_directions using ((creative_id in (select my_staff_creative_ids())));
alter policy designer_note_versions_insert on designer_note_versions with check (((creative_id in (select my_staff_creative_ids())) AND (created_by = auth.uid())));
alter policy designer_note_versions_select on designer_note_versions using ((creative_id in (select my_staff_creative_ids())));
alter policy designer_notes_insert on designer_notes with check (((creative_id in (select my_staff_creative_ids())) AND (updated_by = auth.uid())));
alter policy designer_notes_select on designer_notes using ((creative_id in (select my_staff_creative_ids())));
alter policy designer_notes_update on designer_notes using ((creative_id in (select my_staff_creative_ids()))) with check ((updated_by = auth.uid()));
alter policy production_versions_select on production_versions using ((creative_id in (select my_staff_creative_ids())));
alter policy proofreads_insert on proofreads with check (((creative_id in (select my_staff_creative_ids())) AND (created_by = auth.uid())));
alter policy proofreads_select on proofreads using ((creative_id in (select my_staff_creative_ids())));
alter policy proofreads_update on proofreads using ((creative_id in (select my_staff_creative_ids()))) with check ((creative_id in (select my_staff_creative_ids())));
alter policy reference_images_delete on reference_images using ((creative_id in (select my_staff_creative_ids())));
alter policy reference_images_insert on reference_images with check (((creative_id in (select my_staff_creative_ids())) AND (created_by = auth.uid())));
alter policy reference_images_select on reference_images using ((creative_id in (select my_staff_creative_ids())));
alter policy thumbnail_versions_insert on thumbnail_versions with check (((creative_id in (select my_staff_creative_ids())) AND (created_by = auth.uid())));
