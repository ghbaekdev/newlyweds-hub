-- Muse details replaced the row-matching pipeline. Apply after the app that
-- called read_myhome_detail is no longer deployed. The catalog, its
-- write_revision and replace_myhome_catalog stay: the collector uses them.
drop function public.myhome_detail_processing_report(date);
drop function public.publish_myhome_worker_detail(text, uuid, jsonb, jsonb, jsonb);
drop function public.update_myhome_detail_notice(text, uuid, jsonb, jsonb);
drop function public.claim_myhome_detail(text, uuid);
drop function public.myhome_publication_status(date);
drop function public.read_myhome_detail(text, jsonb);
drop function public.publish_myhome_detail(text, jsonb, jsonb, text[], jsonb, boolean);
drop function public.merge_myhome_worker_sections(jsonb, jsonb);
drop function public.merge_myhome_detail_sections(jsonb, jsonb);
drop function public.myhome_document_version(jsonb);

drop table public.myhome_detail_queue;
drop table public.myhome_detail_work;
drop table public.myhome_published_details;

-- Snapshots saved in the old format cannot be compared with the new details.
update public.saved_housing_notices
  set official_snapshot = null
  where official_snapshot ? 'values';
