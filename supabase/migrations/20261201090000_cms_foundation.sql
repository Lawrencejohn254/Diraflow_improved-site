-- ============================================================================
-- CMS Phase 2: foundation
--
-- Builds on the cms_* tables and cms_private helpers already on the live project
-- (migrations cms_phase1_foundation and cms_homepage_management). Additive only:
--   1. Full publishing lifecycle on cms_pages: draft / scheduled / published / unpublished / archived
--   2. One reusable lifecycle trigger for every future content table
--   3. Media library accepts PDFs (images were the only type) and descriptions
--   4. Wider revision log (schedule, archive, draft, delete)
--   5. Reusable admin RPCs: cms_set_status, cms_delete_content, cms_log_activity
--
-- Rollback: supabase/rollbacks/20261201090000_cms_foundation_down.sql
-- Nothing here touches applications, talent_pool, team_members or any existing policy except
-- cms_pages_public_read (replaced to understand "scheduled").
-- ============================================================================

begin;

-- 1. cms_pages: five-state lifecycle --------------------------------------------------------
alter table public.cms_pages drop constraint if exists cms_pages_status_check;
alter table public.cms_pages
  add constraint cms_pages_status_check
  check (status in ('draft', 'scheduled', 'published', 'unpublished', 'archived'));

alter table public.cms_pages
  add column if not exists scheduled_at   timestamptz,
  add column if not exists archived_at    timestamptz,
  add column if not exists featured_image text;

alter table public.cms_pages drop constraint if exists cms_pages_schedule_check;
alter table public.cms_pages
  add constraint cms_pages_schedule_check
  check (status <> 'scheduled' or scheduled_at is not null);

alter table public.cms_pages drop constraint if exists cms_pages_featured_image_check;
alter table public.cms_pages
  add constraint cms_pages_featured_image_check
  check (featured_image is null or char_length(featured_image) <= 500);

-- 2. Reusable lifecycle trigger -------------------------------------------------------------
-- Works for any table with: status, published_at, scheduled_at, archived_at.
-- "scheduled" content goes live when scheduled_at passes (public RLS checks the clock), so no cron job is needed.
create or replace function cms_private.apply_lifecycle()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  case new.status
    when 'published' then
      new.published_at := coalesce(new.published_at, now());
      new.scheduled_at := null;
      new.archived_at  := null;
    when 'scheduled' then
      new.published_at := null;
      new.archived_at  := null;
    when 'draft' then
      new.published_at := null;
      new.scheduled_at := null;
      new.archived_at  := null;
    when 'unpublished' then          -- keeps published_at as history
      new.scheduled_at := null;
      new.archived_at  := null;
    when 'archived' then
      new.scheduled_at := null;
      new.archived_at  := coalesce(new.archived_at, now());
    else
      null;
  end case;
  return new;
end;
$$;

-- cms_private.touch_page() is left in place (harmless) but no longer used.
drop trigger if exists cms_pages_publish on public.cms_pages;
drop trigger if exists cms_pages_lifecycle on public.cms_pages;
create trigger cms_pages_lifecycle
  before insert or update on public.cms_pages
  for each row execute function cms_private.apply_lifecycle();

-- Public sees published pages, plus scheduled pages whose time has passed. Drafts never.
-- (The expression is inlined on purpose: anon cannot execute functions in cms_private.)
drop policy if exists cms_pages_public_read on public.cms_pages;
create policy cms_pages_public_read on public.cms_pages
  for select to anon, authenticated
  using (status = 'published' or (status = 'scheduled' and scheduled_at <= now()));

-- 3. Media library: PDFs + description -----------------------------------------------------
alter table public.cms_media drop constraint if exists cms_media_mime_type_check;
alter table public.cms_media
  add constraint cms_media_mime_type_check
  check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'application/pdf'));

alter table public.cms_media drop constraint if exists cms_media_size_bytes_check;
alter table public.cms_media
  add constraint cms_media_size_bytes_check
  check (size_bytes > 0 and size_bytes <= 10485760);

alter table public.cms_media add column if not exists description text;
alter table public.cms_media drop constraint if exists cms_media_description_check;
alter table public.cms_media
  add constraint cms_media_description_check
  check (description is null or char_length(description) <= 1000);

update storage.buckets
   set file_size_limit    = 10485760,
       allowed_mime_types = array['image/jpeg','image/png','image/webp','image/gif','image/avif','application/pdf']
 where id = 'cms-media';

-- 4. Revision log: record every lifecycle change ------------------------------------------------
alter table public.cms_revisions drop constraint if exists cms_revisions_action_check;
alter table public.cms_revisions
  add constraint cms_revisions_action_check
  check (action in ('publish', 'restore', 'unpublish', 'schedule', 'archive', 'draft', 'delete'));

-- 5. Reusable admin RPCs ----------------------------------------------------------------------
-- Registry of content tables the generic RPCs may touch. Every table listed here must have
-- an `id uuid` primary key and the lifecycle columns. Later modules add their table with
-- CREATE OR REPLACE FUNCTION (one extra WHEN line per module).
create or replace function cms_private.resolve_content_table(p_table text)
returns text
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select case p_table
    when 'cms_pages' then 'cms_pages'
    else null
  end
$$;

create or replace function public.cms_set_status(
  p_table        text,
  p_id           uuid,
  p_status       text,
  p_scheduled_at timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tbl    text;
  v_row    jsonb;
  v_action text;
begin
  perform cms_private.assert_cms_admin();

  v_tbl := cms_private.resolve_content_table(p_table);
  if v_tbl is null then
    raise exception 'Unknown content type: %', p_table using errcode = '22023';
  end if;
  if p_status not in ('draft', 'scheduled', 'published', 'unpublished', 'archived') then
    raise exception 'Invalid status: %', p_status using errcode = '22023';
  end if;
  if p_status = 'scheduled' and (p_scheduled_at is null or p_scheduled_at <= now()) then
    raise exception 'Choose a publish time in the future' using errcode = '22023';
  end if;

  execute format(
    'update public.%I as t set status = $1, scheduled_at = $2 where t.id = $3 returning to_jsonb(t)', v_tbl)
    into v_row
    using p_status, case when p_status = 'scheduled' then p_scheduled_at else null end, p_id;

  if v_row is null then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;

  v_action := case p_status
    when 'published'   then 'publish'
    when 'unpublished' then 'unpublish'
    when 'scheduled'   then 'schedule'
    when 'archived'    then 'archive'
    else 'draft'
  end;

  insert into public.cms_revisions (content_type, content_key, content, action)
    values (v_tbl, p_id::text, v_row, v_action);

  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_' || v_action, v_tbl, p_id::text,
            'Set ' || coalesce(v_row->>'slug', p_id::text) || ' to ' || p_status);

  return jsonb_build_object(
    'table', v_tbl, 'id', p_id, 'slug', v_row->>'slug', 'status', v_row->>'status',
    'published_at', v_row->>'published_at', 'scheduled_at', v_row->>'scheduled_at');
end;
$$;

create or replace function public.cms_delete_content(p_table text, p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_tbl text;
  v_row jsonb;
begin
  perform cms_private.assert_cms_admin();

  v_tbl := cms_private.resolve_content_table(p_table);
  if v_tbl is null then
    raise exception 'Unknown content type: %', p_table using errcode = '22023';
  end if;

  execute format('select to_jsonb(t) from public.%I as t where t.id = $1', v_tbl) into v_row using p_id;
  if v_row is null then
    raise exception 'Content not found' using errcode = 'P0002';
  end if;
  if v_row->>'status' = 'published' then
    raise exception 'Unpublish this item before deleting it' using errcode = '22023';
  end if;

  -- The final snapshot stays in cms_revisions, so a deletion can be recovered by hand.
  insert into public.cms_revisions (content_type, content_key, content, action)
    values (v_tbl, p_id::text, v_row, 'delete');

  execute format('delete from public.%I where id = $1', v_tbl) using p_id;

  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_delete', v_tbl, p_id::text, 'Deleted ' || coalesce(v_row->>'slug', p_id::text));

  return jsonb_build_object('table', v_tbl, 'id', p_id, 'slug', v_row->>'slug');
end;
$$;

create or replace function public.cms_log_activity(
  p_action text,
  p_table  text,
  p_id     text,
  p_detail text default null
) returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.assert_cms_admin();
  if p_action !~ '^[a-z_]{1,40}$' then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  if cms_private.resolve_content_table(p_table) is null then
    raise exception 'Unknown content type: %', p_table using errcode = '22023';
  end if;
  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_' || p_action, p_table, left(p_id, 120), left(p_detail, 500));
end;
$$;

-- Only signed-in users can call these (and each one re-checks admin + MFA inside).
revoke all on function public.cms_set_status(text, uuid, text, timestamptz) from public, anon;
revoke all on function public.cms_delete_content(text, uuid)                from public, anon;
revoke all on function public.cms_log_activity(text, text, text, text)      from public, anon;
grant execute on function public.cms_set_status(text, uuid, text, timestamptz) to authenticated;
grant execute on function public.cms_delete_content(text, uuid)                to authenticated;
grant execute on function public.cms_log_activity(text, text, text, text)      to authenticated;

commit;
