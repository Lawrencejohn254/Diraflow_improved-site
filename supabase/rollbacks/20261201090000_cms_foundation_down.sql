-- Rolls back 20261201090000_cms_foundation.sql.
-- WARNING: dropping the new columns discards any scheduled/archived state and featured images.
-- The status check below only allows draft/published, so convert other states first (done here).
begin;

drop function if exists public.cms_log_activity(text, text, text, text);
drop function if exists public.cms_delete_content(text, uuid);
drop function if exists public.cms_set_status(text, uuid, text, timestamptz);
drop function if exists cms_private.resolve_content_table(text);

drop trigger if exists cms_pages_lifecycle on public.cms_pages;
drop trigger if exists cms_pages_publish on public.cms_pages;
create trigger cms_pages_publish
  before insert or update on public.cms_pages
  for each row execute function cms_private.touch_page();
drop function if exists cms_private.apply_lifecycle();

-- The policy references scheduled_at, so it must be replaced before the column can be dropped.
drop policy if exists cms_pages_public_read on public.cms_pages;
create policy cms_pages_public_read on public.cms_pages
  for select to anon, authenticated using (status = 'published');

update public.cms_pages set status = 'draft' where status in ('scheduled', 'unpublished', 'archived');

alter table public.cms_pages drop constraint if exists cms_pages_schedule_check;
alter table public.cms_pages drop constraint if exists cms_pages_featured_image_check;
alter table public.cms_pages drop constraint if exists cms_pages_status_check;
alter table public.cms_pages
  add constraint cms_pages_status_check check (status in ('draft', 'published'));
alter table public.cms_pages
  drop column if exists scheduled_at,
  drop column if exists archived_at,
  drop column if exists featured_image;

-- Media: remove any PDFs first or the stricter constraint will refuse to apply.
delete from public.cms_media where mime_type = 'application/pdf';
alter table public.cms_media drop constraint if exists cms_media_description_check;
alter table public.cms_media drop column if exists description;
alter table public.cms_media drop constraint if exists cms_media_mime_type_check;
alter table public.cms_media
  add constraint cms_media_mime_type_check
  check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'));
alter table public.cms_media drop constraint if exists cms_media_size_bytes_check;
alter table public.cms_media
  add constraint cms_media_size_bytes_check check (size_bytes > 0 and size_bytes <= 5242880);
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif']
 where id = 'cms-media';

delete from public.cms_revisions where action in ('schedule', 'archive', 'draft', 'delete');
alter table public.cms_revisions drop constraint if exists cms_revisions_action_check;
alter table public.cms_revisions
  add constraint cms_revisions_action_check check (action in ('publish', 'restore', 'unpublish'));

commit;
