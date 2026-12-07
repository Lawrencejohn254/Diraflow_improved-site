-- Rolls back 20261201180000_cms_homepage.sql, restoring the earlier (unused) placeholder design.
-- WARNING: deletes the nine homepage sections, their drafts and their publish history (cms_revisions of type homepage_section).
-- The website keeps working: the homepage falls back to its built-in content when the sections are missing.
begin;

drop function if exists public.cms_set_homepage_visibility(text, boolean);
drop trigger if exists cms_homepage_sections_validate on public.cms_homepage_sections;
drop trigger if exists cms_homepage_drafts_validate on public.cms_homepage_drafts;
drop function if exists cms_private.validate_homepage_row();

delete from public.cms_homepage_sections;   -- drafts go with them (cascade)
delete from public.cms_revisions where content_type = 'homepage_section';

alter table public.cms_homepage_sections drop constraint if exists cms_homepage_sections_section_key_check;
alter table public.cms_homepage_sections
  add constraint cms_homepage_sections_section_key_check
  check (section_key in ('hero', 'intro', 'solutions', 'industries', 'stats', 'featured_projects', 'testimonials', 'final_cta'));

insert into public.cms_homepage_sections (section_key, label, display_order, is_visible, content, status) values
  ('hero', 'Hero', 10, true, '{}', 'unpublished'),
  ('intro', 'Company Introduction', 20, true, '{}', 'unpublished'),
  ('solutions', 'Solutions Preview', 30, true, '{}', 'unpublished'),
  ('industries', 'Industries Preview', 40, true, '{}', 'unpublished'),
  ('stats', 'Company Statistics', 50, true, '{}', 'unpublished'),
  ('featured_projects', 'Featured Projects', 60, true, '{}', 'unpublished'),
  ('testimonials', 'Testimonials Preview', 70, true, '{}', 'unpublished'),
  ('final_cta', 'Final Call to Action', 80, true, '{}', 'unpublished');

drop policy if exists cms_homepage_sections_public_read on public.cms_homepage_sections;
create policy cms_homepage_sections_public_read on public.cms_homepage_sections
  for select to anon, authenticated using (status = 'published');

-- The earlier generic validator, exactly as it was.
create or replace function cms_private.validate_homepage_content(p_key text, p jsonb)
returns void
language plpgsql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
declare arr jsonb; it jsonb;
begin
  if jsonb_typeof(p) <> 'object' then raise exception 'Content must be an object'; end if;
  if pg_column_size(p) > 65536 then raise exception 'Content too large (64 KB max)'; end if;

  if p_key = 'hero' then
    if coalesce(btrim(p->>'headline'), '') = '' then raise exception 'Hero headline is required'; end if;
    if char_length(p->>'headline') > 200 then raise exception 'Hero headline too long (200 max)'; end if;
    if char_length(coalesce(p->>'description','')) > 800 then raise exception 'Hero description too long (800 max)'; end if;
    if not (cms_private.valid_link(p->>'primary_cta_href') and cms_private.valid_link(p->>'secondary_cta_href')) then
      raise exception 'Invalid link: use /path, https://..., #anchor or mailto:'; end if;
    if coalesce(p->>'primary_cta_text','') <> '' and coalesce(p->>'primary_cta_href','') = '' then
      raise exception 'Primary button needs a destination'; end if;
    if coalesce(p->>'secondary_cta_text','') <> '' and coalesce(p->>'secondary_cta_href','') = '' then
      raise exception 'Secondary button needs a destination'; end if;
  elsif p_key = 'intro' then
    if coalesce(btrim(p->>'heading'), '') = '' then raise exception 'Introduction heading is required'; end if;
    if not cms_private.valid_link(p->>'cta_href') then raise exception 'Invalid link'; end if;
  elsif p_key = 'final_cta' then
    if coalesce(btrim(p->>'heading'), '') = '' then raise exception 'Final CTA heading is required'; end if;
    if coalesce(btrim(p->>'button_text'), '') = '' or coalesce(p->>'button_href','') = '' then
      raise exception 'Final CTA needs button text and destination'; end if;
    if not cms_private.valid_link(p->>'button_href') then raise exception 'Invalid link'; end if;
  end if;

  if p_key in ('solutions','industries','testimonials','stats','featured_projects') then
    arr := p->'items';
    if arr is not null then
      if jsonb_typeof(arr) <> 'array' then raise exception 'items must be a list'; end if;
      if jsonb_array_length(arr) > 24 then raise exception 'Too many items (24 max)'; end if;
      for it in select e from jsonb_array_elements(arr) e loop
        if jsonb_typeof(it) <> 'object' then raise exception 'Each item must be an object'; end if;
        if p_key in ('solutions','industries','testimonials') and coalesce(btrim(it->>'ref'), '') = '' then
          raise exception 'Each selected item needs a reference'; end if;
        if p_key = 'stats' and (coalesce(btrim(it->>'value'), '') = '' or coalesce(btrim(it->>'label'), '') = '') then
          raise exception 'Each statistic needs a value and a label'; end if;
        if p_key = 'featured_projects' then
          if coalesce(btrim(it->>'title'), '') = '' then raise exception 'Each project needs a title'; end if;
          if not cms_private.valid_link(it->>'href') then raise exception 'Invalid project link'; end if;
          if coalesce(it->>'status','draft') not in ('draft','published') then
            raise exception 'Project status must be draft or published'; end if;
        end if;
      end loop;
    end if;
  end if;
end;
$$;

drop function if exists cms_private.homepage_spec(text);
drop function if exists cms_private.v_node(jsonb, jsonb, text);
drop function if exists cms_private.v_fields(jsonb, jsonb, text);
drop function if exists cms_private.safe_asset_url(text);
commit;
