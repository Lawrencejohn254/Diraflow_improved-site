-- Rolls back 20261201120000_cms_careers.sql.
-- WARNING: this DELETES the cms_jobs table (all job content managed in the CMS) and the two new columns on
-- applications (job_id, assessment_snapshot). Existing applications rows are kept; `position` is untouched.
-- Run it only if you are going back to the hardcoded careers page (redeploy the previous code first).
begin;

drop trigger if exists applications_guard_job on public.applications;
drop function if exists cms_private.guard_application_job();
alter table public.applications drop column if exists assessment_snapshot;
alter table public.applications drop column if exists job_id;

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

create or replace function cms_private.touch_row()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' and tg_table_name in ('cms_pages') then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  return new;
end;
$$;

drop table if exists public.cms_jobs;
drop function if exists cms_private.validate_job();

commit;
