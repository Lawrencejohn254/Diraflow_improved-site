-- ============================================================================
-- CMS Phase 3: Careers (job openings)
--
-- REQUIRES the Phase 2 migration (20261201090000_cms_foundation) to be applied first.
--
--   1. public.cms_jobs: job openings with the Phase 2 lifecycle, per-job assessment questions,
--      an "accepting applications" switch and an optional deadline.
--   2. applications gets two NULLABLE columns (job_id, assessment_snapshot) and one BEFORE INSERT
--      trigger. The trigger does nothing unless job_id is set, so any insert that does not send
--      a job_id (including the current live careers page) behaves exactly as before.
--   3. Your two current openings are copied in as PUBLISHED with identical text; their open/closed
--      state is read from job_settings. job_settings itself is left untouched.
--
-- Rollback: supabase/rollbacks/20261201120000_cms_careers_down.sql
-- ============================================================================

begin;

-- 1. Table -------------------------------------------------------------------------------------
create table if not exists public.cms_jobs (
  id                   uuid primary key default gen_random_uuid(),
  slug                 text not null unique
                         check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  title                text not null check (char_length(btrim(title)) between 1 and 200),
  tagline              text check (tagline is null or char_length(tagline) <= 200),
  summary              text check (summary is null or char_length(summary) <= 1000),
  responsibilities     text[] not null default '{}' check (cardinality(responsibilities) <= 30),
  requirements         text[] not null default '{}' check (cardinality(requirements) <= 30),
  -- [{ "name": "q1", "type": "textarea" | "select", "label": "...", "options": ["..."] }, ...]
  assessment           jsonb not null default '[]'::jsonb,
  accepts_applications boolean not null default true,
  application_deadline date,
  display_order        integer not null default 100 check (display_order between 0 and 9999),
  status               text not null default 'draft'
                         check (status in ('draft', 'scheduled', 'published', 'unpublished', 'archived')),
  published_at         timestamptz,
  scheduled_at         timestamptz,
  archived_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  created_by           uuid,
  updated_by           uuid,
  constraint cms_jobs_schedule_check check (status <> 'scheduled' or scheduled_at is not null)
);

create index if not exists cms_jobs_status_order_idx on public.cms_jobs (status, display_order);

-- Content rules that a CHECK constraint cannot express (per-item checks). Errors are written for editors.
create or replace function cms_private.validate_job()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
declare
  item   text;
  q      jsonb;
  names  text[] := '{}';
  opts   jsonb;
  o      jsonb;
begin
  foreach item in array new.responsibilities loop
    if btrim(item) = '' or char_length(item) > 300 then
      raise exception 'Each responsibility must be 1 to 300 characters' using errcode = '22023';
    end if;
  end loop;
  foreach item in array new.requirements loop
    if btrim(item) = '' or char_length(item) > 300 then
      raise exception 'Each requirement must be 1 to 300 characters' using errcode = '22023';
    end if;
  end loop;

  if jsonb_typeof(new.assessment) <> 'array' then
    raise exception 'Assessment must be a list of questions' using errcode = '22023';
  end if;
  if jsonb_array_length(new.assessment) > 20 then
    raise exception 'An assessment can have at most 20 questions' using errcode = '22023';
  end if;
  if pg_column_size(new.assessment) > 65536 then
    raise exception 'Assessment is too large' using errcode = '22023';
  end if;

  for q in select e from jsonb_array_elements(new.assessment) e loop
    if jsonb_typeof(q) <> 'object' then
      raise exception 'Each question must be an object' using errcode = '22023';
    end if;
    if coalesce(q->>'name', '') !~ '^q[0-9]{1,2}$' or (q->>'name') = any (names) then
      raise exception 'Question names must be unique (q1, q2, ...)' using errcode = '22023';
    end if;
    names := names || (q->>'name');
    if coalesce(btrim(q->>'label'), '') = '' or char_length(q->>'label') > 500 then
      raise exception 'Each question needs text of 1 to 500 characters' using errcode = '22023';
    end if;
    if coalesce(q->>'type', '') not in ('textarea', 'select') then
      raise exception 'Question type must be a long answer or multiple choice' using errcode = '22023';
    end if;
    if q->>'type' = 'select' then
      opts := q->'options';
      if opts is null or jsonb_typeof(opts) <> 'array' or jsonb_array_length(opts) not between 2 and 8 then
        raise exception 'Multiple choice questions need 2 to 8 options' using errcode = '22023';
      end if;
      for o in select e from jsonb_array_elements(opts) e loop
        if jsonb_typeof(o) <> 'string' or btrim(o #>> '{}') = '' or char_length(o #>> '{}') > 200 then
          raise exception 'Each option must be 1 to 200 characters' using errcode = '22023';
        end if;
      end loop;
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists cms_jobs_validate on public.cms_jobs;
create trigger cms_jobs_validate before insert or update on public.cms_jobs
  for each row execute function cms_private.validate_job();

drop trigger if exists cms_jobs_lifecycle on public.cms_jobs;
create trigger cms_jobs_lifecycle before insert or update on public.cms_jobs
  for each row execute function cms_private.apply_lifecycle();

-- touch_row() stamps updated_at/updated_by (and created_by on insert) for the tables it lists.
create or replace function cms_private.touch_row()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' and tg_table_name in ('cms_pages', 'cms_jobs') then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  return new;
end;
$$;

drop trigger if exists cms_jobs_touch on public.cms_jobs;
create trigger cms_jobs_touch before insert or update on public.cms_jobs
  for each row execute function cms_private.touch_row();

-- Same access model as cms_pages: visitors see live jobs only; admins (with MFA) manage everything.
alter table public.cms_jobs enable row level security;

drop policy if exists cms_jobs_public_read on public.cms_jobs;
create policy cms_jobs_public_read on public.cms_jobs
  for select to anon, authenticated
  using (status = 'published' or (status = 'scheduled' and scheduled_at <= now()));

drop policy if exists cms_jobs_admin_all on public.cms_jobs;
create policy cms_jobs_admin_all on public.cms_jobs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists require_aal2_for_mfa_roles on public.cms_jobs;
create policy require_aal2_for_mfa_roles on public.cms_jobs
  as restrictive for all to authenticated
  using (public.mfa_satisfied()) with check (public.mfa_satisfied());

revoke all on public.cms_jobs from anon, authenticated;
grant select on public.cms_jobs to anon;
grant select, insert, update, delete on public.cms_jobs to authenticated;

-- 2. Register with the Phase 2 lifecycle RPCs (publish / schedule / archive / delete + audit trail) ---------
create or replace function cms_private.resolve_content_table(p_table text)
returns text
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select case p_table
    when 'cms_pages' then 'cms_pages'
    when 'cms_jobs'  then 'cms_jobs'
    else null
  end
$$;

-- 3. Applications: link to the job and keep the questions that were asked ---------------------------------
alter table public.applications
  add column if not exists job_id uuid references public.cms_jobs (id) on delete set null,
  add column if not exists assessment_snapshot jsonb;

create index if not exists applications_job_id_idx on public.applications (job_id);

-- Only acts when job_id is present. Enforces on the server what the browser only checked before:
-- a job that is closed, past its deadline or not published cannot receive applications. It also stamps the
-- real job title and the questions as they were when the person applied (the client cannot spoof either).
create or replace function cms_private.guard_application_job()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  j public.cms_jobs;
begin
  if new.job_id is null then
    return new;
  end if;
  select * into j from public.cms_jobs where id = new.job_id;
  if not found
     or not (j.status = 'published' or (j.status = 'scheduled' and j.scheduled_at <= now()))
     or not j.accepts_applications
     or (j.application_deadline is not null and j.application_deadline < current_date) then
    raise exception 'This position is not accepting applications.' using errcode = 'P0001';
  end if;
  new.position := j.title;
  new.assessment_snapshot := j.assessment;
  return new;
end;
$$;

drop trigger if exists applications_guard_job on public.applications;
create trigger applications_guard_job before insert on public.applications
  for each row execute function cms_private.guard_application_job();

-- 4. Copy today's two openings (identical text and questions; open/closed read from job_settings) -----------
insert into public.cms_jobs (slug, title, tagline, summary, responsibilities, requirements, assessment, accepts_applications, display_order, status)
select 'image-annotation-specialist', 'Image Annotation Specialist', 'Remote · Contract · AI Training Data', 'Join our AI training data team and help improve machine learning models by accurately labeling and reviewing image datasets.',
  array['Annotate images using provided guidelines', 'Identify objects, categories, attributes, and visual elements', 'Maintain high accuracy and consistency across datasets', 'Review annotations and correct mistakes', 'Follow detailed project instructions', 'Provide feedback when guidelines are unclear'],
  array['Excellent attention to detail', 'Ability to follow written instructions', 'Strong visual recognition skills', 'Reliable internet connection', 'Basic computer skills', 'Previous annotation experience is an advantage'],
  '[{"name":"q1","type":"textarea","label":"Explain what image annotation means and why accuracy matters."},{"name":"q2","type":"textarea","label":"An object is partially hidden in an image. How would you decide whether to annotate it?"},{"name":"q3","type":"textarea","label":"If annotation instructions are unclear, what steps would you take?"},{"name":"q4","type":"textarea","label":"Two annotators label the same image differently. How would you resolve the difference?"},{"name":"q5","type":"textarea","label":"What methods do you use to maintain accuracy during repetitive annotation work?"},{"name":"q6","type":"select","label":"Which approach best describes correct bounding-box annotation?","options":["Box drawn loosely around the general area of the object","Box drawn tightly to the visible edges of the object, including visible occluded parts","Box drawn only around the most visible 50% of the object","Box skipped if the object is partially hidden"]},{"name":"q7","type":"select","label":"You review a labeled image and find an object category is wrong but the box placement is correct. What''s the best action?","options":["Leave it as is since the box is correct","Delete the annotation entirely","Correct the category label while keeping the accurate box","Flag the entire image as unusable"]}]'::jsonb,
  coalesce((select s.is_open from public.job_settings s where s.job_name = 'Image Annotation Specialist' limit 1), true),
  10, 'published'
where not exists (select 1 from public.cms_jobs where slug = 'image-annotation-specialist');

insert into public.cms_jobs (slug, title, tagline, summary, responsibilities, requirements, assessment, accepts_applications, display_order, status)
select 'image-quality-assessment-specialist', 'Image Quality Assessment Specialist', 'Remote · Contract · AI Evaluation', 'Evaluate images and AI-generated visual content to ensure accuracy, realism, and quality standards.',
  array['Compare images and determine quality differences', 'Evaluate realism, clarity, composition, and visual accuracy', 'Identify defects and inconsistencies', 'Provide structured quality feedback', 'Review AI-generated images against evaluation criteria'],
  array['Strong visual judgment', 'High attention to small details', 'Ability to make objective decisions', 'Understanding of image quality concepts', 'Experience with digital images or AI evaluation is a plus'],
  '[{"name":"q1","type":"textarea","label":"What makes an image high quality?"},{"name":"q2","type":"textarea","label":"Compare two images mentally from a recent project you''ve seen — explain how you''d decide which is better and why."},{"name":"q3","type":"textarea","label":"Rate how important each factor is to you when evaluating images (Realism, Sharpness, Lighting, Composition, Accuracy) — explain your priority order."},{"name":"q4","type":"select","label":"Which of these is NOT typically a visual defect to flag in AI-generated images?","options":["Blur or distortion","Incorrect or extra objects","Natural lighting variation across a scene","Unrealistic anatomical or structural details"]},{"name":"q5","type":"select","label":"When two images are close in quality, what should guide your final decision?","options":["Personal preference only","Whichever image was generated first","Objective criteria: realism, clarity, composition, and accuracy against the brief","Image file size"]},{"name":"q6","type":"textarea","label":"Explain your reasoning process when selecting the better of two similar images."}]'::jsonb,
  coalesce((select s.is_open from public.job_settings s where s.job_name = 'Image Quality Assessment Specialist' limit 1), true),
  20, 'published'
where not exists (select 1 from public.cms_jobs where slug = 'image-quality-assessment-specialist');


commit;
