-- ============================================================================
-- CMS Phase 6: Solutions and Industries
--
-- REQUIRES Phases 2, 3, 4 and 5 (it extends their validation and publishing functions).
--
--   * cms_solutions   one row per solution: its card on /solutions and, for "template" solutions, the whole page at /<slug>.
--                     "custom" rows (image-annotation, data-classification) keep their hand-built page in code; only the card is managed.
--   * cms_industries  one row per industry: its card on /industries (optional) and its detail page.
--   * Two page documents (cms_settings keys page_solutions, page_industries) for the text on the two index pages,
--     with draft / publish exactly like the Phase 4 site settings.
--   * Content rules are one spec the website, admin forms and database share. The validator learns three new field types:
--     limited formatting (<em>, <strong>, <br> only), on/off, and strictly validated colors. Image paths may contain plain spaces.
--   * Solutions and industries use the same lifecycle as jobs (draft, scheduled, published, unpublished, archived).
--   * Seeded as PUBLISHED with exactly what the pages say today.
--
-- Rollback: supabase/rollbacks/20261201210000_cms_catalog_down.sql
-- ============================================================================

begin;

-- 1. Validator: new field types, relaxed image rule ----------------------------------------------------------------
create or replace function cms_private.safe_asset_url(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select u is not null
     and char_length(u) between 1 and 500
     and u !~ '[[:cntrl:]\\]'
     and ((u ~ '^/' and u !~ '^//') or u ~* '^https://[^/[:space:]]+')
$$;

create or replace function cms_private.safe_color(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select u ~ '^#[0-9a-fA-F]{6}$'
      or u ~ '^rgba?\([[:space:]]*(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])[[:space:]]*,[[:space:]]*(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])[[:space:]]*,[[:space:]]*(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])[[:space:]]*(,[[:space:]]*(0|1|0?\.[0-9]{1,3})[[:space:]]*)?\)$'
$$;

create or replace function cms_private.v_node(v jsonb, n jsonb, lbl text)
returns void
language plpgsql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
declare
  t text := n ->> 't';
  req boolean := coalesce((n ->> 'req')::boolean, false);
  absent boolean := (v is null or jsonb_typeof(v) = 'null');
  s text; num numeric; arr jsonb; it jsonb; i int := 0; item jsonb; ilabel text; k text;
begin
  if t = 'text' then
    if absent then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if jsonb_typeof(v) <> 'string' then raise exception '% must be text.', lbl using errcode = '22023'; end if;
    s := v #>> '{}';
    if req and s ~ '^[[:space:]]*$' then raise exception '% is required.', lbl using errcode = '22023'; end if;
    if char_length(s) > (n ->> 'max')::int then
      raise exception '% must be % characters or fewer.', lbl, n ->> 'max' using errcode = '22023';
    end if;

  elsif t = 'link' or t = 'asset' then
    if absent or v = '""'::jsonb then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if t = 'link' and (jsonb_typeof(v) <> 'string' or not cms_private.safe_url(v #>> '{}')) then
      raise exception '% must start with / or https:// (or be a #anchor, mailto: or tel: link).', lbl using errcode = '22023';
    end if;
    if t = 'asset' and (jsonb_typeof(v) <> 'string' or not cms_private.safe_asset_url(v #>> '{}')) then
      raise exception '% must be a path starting with / or an https:// address.', lbl using errcode = '22023';
    end if;

  elsif t = 'num' then
    if absent then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if jsonb_typeof(v) <> 'number' then raise exception '% must be a number.', lbl using errcode = '22023'; end if;
    num := (v #>> '{}')::numeric;
    if coalesce((n ->> 'int')::boolean, false) and num <> trunc(num) then
      raise exception '% must be a whole number.', lbl using errcode = '22023';
    end if;
    if num < (n ->> 'min')::numeric or num > (n ->> 'max')::numeric then
      raise exception '% must be between % and %.', lbl, n ->> 'min', n ->> 'max' using errcode = '22023';
    end if;

  elsif t = 'rich' then
    if absent then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if jsonb_typeof(v) <> 'string' then raise exception '% must be text.', lbl using errcode = '22023'; end if;
    s := v #>> '{}';
    if req and s ~ '^[[:space:]]*$' then raise exception '% is required.', lbl using errcode = '22023'; end if;
    if char_length(s) > (n ->> 'max')::int then
      raise exception '% must be % characters or fewer.', lbl, n ->> 'max' using errcode = '22023';
    end if;
    if regexp_replace(s, '</?(em|strong)>|<br[[:space:]]*/?>', '', 'gi') ~ '[<>]' then
      raise exception '% can only use <em>, <strong> and <br> formatting.', lbl using errcode = '22023';
    end if;

  elsif t = 'bool' then
    if not absent and jsonb_typeof(v) <> 'boolean' then raise exception '% must be on or off.', lbl using errcode = '22023'; end if;

  elsif t = 'color' then
    if absent or v = '""'::jsonb then
      if req then raise exception '% is required.', lbl using errcode = '22023'; end if;
      return;
    end if;
    if jsonb_typeof(v) <> 'string' or not cms_private.safe_color(v #>> '{}') then
      raise exception '% must be a color like #c8922a or rgba(200,146,42,0.16).', lbl using errcode = '22023';
    end if;

  elsif t = 'title' then
    if absent then raise exception '% is required.', lbl using errcode = '22023'; end if;
    if jsonb_typeof(v) <> 'object' then raise exception '% is not valid.', lbl using errcode = '22023'; end if;
    foreach k in array array['before', 'em', 'after'] loop
      if (v -> k) is not null and jsonb_typeof(v -> k) <> 'null' then
        if jsonb_typeof(v -> k) <> 'string' then raise exception '% must be text.', lbl using errcode = '22023'; end if;
        if char_length(v ->> k) > 120 then raise exception '% must be 120 characters or fewer.', lbl using errcode = '22023'; end if;
      end if;
    end loop;
    if coalesce(v ->> 'before', '') ~ '^[[:space:]]*$' and coalesce(v ->> 'em', '') ~ '^[[:space:]]*$' and coalesce(v ->> 'after', '') ~ '^[[:space:]]*$' then
      raise exception '% is required.', lbl using errcode = '22023';
    end if;

  elsif t = 'cta' then
    if absent then return; end if;
    if jsonb_typeof(v) <> 'object' then raise exception '% is not valid.', lbl using errcode = '22023'; end if;
    perform cms_private.v_node(v -> 'text', jsonb_build_object('t', 'text', 'max', 40), lbl || ' text');
    perform cms_private.v_node(v -> 'href', jsonb_build_object('t', 'link'), lbl || ' address');
    if coalesce(v ->> 'text', '') !~ '^[[:space:]]*$' and coalesce(v ->> 'href', '') = '' then
      raise exception '% needs a destination.', lbl using errcode = '22023';
    end if;

  elsif t = 'obj' then
    if not absent and jsonb_typeof(v) <> 'object' then raise exception '% is not valid.', lbl using errcode = '22023'; end if;
    perform cms_private.v_fields(case when absent then '{}'::jsonb else v end, n -> 'fields', lbl);

  elsif t = 'list' then
    if not absent and jsonb_typeof(v) <> 'array' then raise exception '% must be a list.', lbl using errcode = '22023'; end if;
    arr := case when absent then '[]'::jsonb else v end;
    if jsonb_array_length(arr) < (n ->> 'min')::int then raise exception '%: add at least %.', lbl, n ->> 'min' using errcode = '22023'; end if;
    if jsonb_array_length(arr) > (n ->> 'max')::int then raise exception '%: at most % items.', lbl, n ->> 'max' using errcode = '22023'; end if;
    item := n -> 'item';
    for it in select e from jsonb_array_elements(arr) e loop
      i := i + 1;
      ilabel := (item ->> 'label') || ' ' || i;
      if item ->> 't' = 'obj' then
        if jsonb_typeof(it) <> 'object' then raise exception '% is not valid.', ilabel using errcode = '22023'; end if;
        perform cms_private.v_fields(it, item -> 'fields', ilabel);
      else
        perform cms_private.v_node(it, item, ilabel);
      end if;
    end loop;
  end if;
end;
$$;

-- 2. The rules for solutions, industries and the two page documents (generated from lib/cms/catalog-spec.ts) -------------
create or replace function cms_private.catalog_spec(p_kind text)
returns jsonb
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select case p_kind
    when 'solution_card' then '{"t":"obj","label":"Card","fields":{"icon":{"t":"text","label":"Icon","max":8},"title":{"t":"text","label":"Title","max":120,"req":true},"summary":{"t":"text","label":"Summary","max":300,"req":true},"image":{"t":"asset","label":"Image","req":true},"image_alt":{"t":"text","label":"Image description","max":120},"badge":{"t":"text","label":"Badge","max":30}}}'::jsonb
    when 'solution_page' then '{"t":"obj","label":"Page","fields":{"meta":{"t":"obj","label":"Search appearance","fields":{"title":{"t":"text","label":"Page title","max":120,"req":true},"description":{"t":"text","label":"Description","max":320},"og_title":{"t":"text","label":"Social title","max":120},"og_description":{"t":"text","label":"Social description","max":320}}},"head":{"t":"obj","label":"Top of page","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"rich","label":"Title","max":200,"req":true},"intro":{"t":"text","label":"Introduction","max":600}}},"back_label":{"t":"text","label":"Back button text","max":40,"req":true},"types":{"t":"obj","label":"Types section","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"intro":{"t":"text","label":"Introduction","max":500},"items":{"t":"list","label":"Type","min":1,"max":12,"item":{"t":"obj","label":"Type","fields":{"reverse":{"t":"bool","label":"Image on the right"},"title":{"t":"text","label":"Title","max":120,"req":true},"image":{"t":"asset","label":"Image","req":true},"image_alt":{"t":"text","label":"Image description","max":120},"description":{"t":"text","label":"Description","max":1200,"req":true},"use_cases":{"t":"rich","label":"Use cases","max":1000}}}}}},"quality":{"t":"obj","label":"Quality section","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"intro":{"t":"text","label":"Introduction","max":500},"bad":{"t":"obj","label":"The weaker option","fields":{"label":{"t":"text","label":"Label","max":60},"heading":{"t":"text","label":"Heading","max":120},"items":{"t":"list","label":"Point","min":1,"max":10,"item":{"t":"text","label":"Point","max":200,"req":true}}}},"good":{"t":"obj","label":"Your standard","fields":{"label":{"t":"text","label":"Label","max":60},"heading":{"t":"text","label":"Heading","max":120},"items":{"t":"list","label":"Point","min":1,"max":10,"item":{"t":"text","label":"Point","max":200,"req":true}}}}}},"cta":{"t":"obj","label":"Enquiry section","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"text":{"t":"text","label":"Text","max":500},"bullets":{"t":"list","label":"Point","min":0,"max":6,"item":{"t":"obj","label":"Point","fields":{"icon":{"t":"text","label":"Icon","max":8},"text":{"t":"text","label":"Text","max":160,"req":true},"href":{"t":"link","label":"Link address"}}}},"form_title":{"t":"text","label":"Form heading","max":80},"form_intro":{"t":"text","label":"Form introduction","max":300},"form_subject":{"t":"text","label":"Email subject line","max":120},"select_label":{"t":"text","label":"Dropdown label","max":80},"select_placeholder":{"t":"text","label":"Dropdown placeholder","max":80},"options":{"t":"list","label":"Dropdown option","min":1,"max":15,"item":{"t":"text","label":"Option","max":80,"req":true}},"brief_placeholder":{"t":"text","label":"Brief placeholder","max":160},"submit_label":{"t":"text","label":"Button text","max":40},"success_message":{"t":"text","label":"Success message","max":200},"error_message":{"t":"text","label":"Error message","max":200},"footnote":{"t":"text","label":"Small print","max":120}}}}}'::jsonb
    when 'industry_card' then '{"t":"obj","label":"Card","fields":{"icon":{"t":"text","label":"Icon","max":8},"title":{"t":"text","label":"Title","max":120,"req":true},"summary":{"t":"text","label":"Summary","max":500,"req":true},"image":{"t":"asset","label":"Image","req":true},"image_alt":{"t":"text","label":"Image description","max":120},"tags":{"t":"list","label":"Tag","min":0,"max":3,"item":{"t":"text","label":"Tag","max":30,"req":true}},"features":{"t":"list","label":"Feature","min":0,"max":8,"item":{"t":"text","label":"Feature","max":200,"req":true}},"link":{"t":"link","label":"Link address"},"dark":{"t":"bool","label":"Dark featured style"},"cta_label":{"t":"text","label":"Button text","max":40},"show_email":{"t":"bool","label":"Show the email line"}}}'::jsonb
    when 'industry_detail' then '{"t":"obj","label":"Detail page","fields":{"title":{"t":"text","label":"Title","max":120,"req":true},"intro":{"t":"text","label":"Introduction","max":800,"req":true},"image":{"t":"asset","label":"Image","req":true},"accent":{"t":"color","label":"Accent color","req":true},"accent_soft":{"t":"color","label":"Soft accent color","req":true},"bullets":{"t":"list","label":"Bullet","min":0,"max":8,"item":{"t":"text","label":"Bullet","max":200,"req":true}},"chips":{"t":"list","label":"Chip","min":0,"max":8,"item":{"t":"text","label":"Chip","max":40,"req":true}},"impact_title":{"t":"text","label":"Impact heading","max":160},"impact_text":{"t":"text","label":"Impact text","max":600},"pillars":{"t":"list","label":"Pillar","min":0,"max":6,"item":{"t":"obj","label":"Pillar","fields":{"heading":{"t":"text","label":"Heading","max":80,"req":true},"text":{"t":"text","label":"Text","max":400,"req":true}}}}}}'::jsonb
    when 'page_solutions' then '{"t":"obj","label":"Solutions page","fields":{"head":{"t":"obj","label":"Top of page","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"rich","label":"Title","max":200,"req":true},"intro":{"t":"text","label":"Introduction","max":600}}},"list":{"t":"obj","label":"Solutions list","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"intro":{"t":"text","label":"Introduction","max":400},"card_link_label":{"t":"text","label":"Card link text","max":40}}},"quality":{"t":"obj","label":"Comparison","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"intro":{"t":"text","label":"Introduction","max":500},"bad":{"t":"obj","label":"The weaker option","fields":{"label":{"t":"text","label":"Label","max":60},"heading":{"t":"text","label":"Heading","max":120},"items":{"t":"list","label":"Point","min":1,"max":10,"item":{"t":"text","label":"Point","max":200,"req":true}}}},"good":{"t":"obj","label":"Your standard","fields":{"label":{"t":"text","label":"Label","max":60},"heading":{"t":"text","label":"Heading","max":120},"items":{"t":"list","label":"Point","min":1,"max":10,"item":{"t":"text","label":"Point","max":200,"req":true}}}}}},"cta":{"t":"obj","label":"Enquiry section","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"text":{"t":"text","label":"Text","max":500},"bullets":{"t":"list","label":"Point","min":0,"max":6,"item":{"t":"obj","label":"Point","fields":{"icon":{"t":"text","label":"Icon","max":8},"text":{"t":"text","label":"Text","max":160,"req":true},"href":{"t":"link","label":"Link address"}}}},"form_title":{"t":"text","label":"Form heading","max":80},"form_intro":{"t":"text","label":"Form introduction","max":300},"form_subject":{"t":"text","label":"Email subject line","max":120},"select_label":{"t":"text","label":"Dropdown label","max":80},"select_placeholder":{"t":"text","label":"Dropdown placeholder","max":80},"options":{"t":"list","label":"Dropdown option","min":1,"max":15,"item":{"t":"text","label":"Option","max":80,"req":true}},"brief_placeholder":{"t":"text","label":"Brief placeholder","max":160},"submit_label":{"t":"text","label":"Button text","max":40},"success_message":{"t":"text","label":"Success message","max":200},"error_message":{"t":"text","label":"Error message","max":200},"footnote":{"t":"text","label":"Small print","max":120}}}}}'::jsonb
    when 'page_industries' then '{"t":"obj","label":"Industries page","fields":{"head":{"t":"obj","label":"Top of page","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"rich","label":"Title","max":200,"req":true},"intro":{"t":"text","label":"Introduction","max":600}}},"stats":{"t":"list","label":"Number","min":0,"max":6,"item":{"t":"obj","label":"Number","fields":{"value":{"t":"text","label":"Figure","max":12,"req":true},"label":{"t":"text","label":"Caption","max":60,"req":true},"sub":{"t":"text","label":"Detail line","max":80}}}},"cards":{"t":"obj","label":"Industry cards","fields":{"quote_label":{"t":"text","label":"Quote button text","max":40},"more_label":{"t":"text","label":"Details button text","max":40},"email_prefix":{"t":"text","label":"Email line text","max":40},"email":{"t":"text","label":"Email address","max":120}}},"difference":{"t":"obj","label":"Comparison","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"rich","label":"Heading","max":200},"intro":{"t":"text","label":"Introduction","max":500},"bad":{"t":"obj","label":"The weaker option","fields":{"label":{"t":"text","label":"Label","max":60},"heading":{"t":"text","label":"Heading","max":120},"items":{"t":"list","label":"Point","min":1,"max":10,"item":{"t":"text","label":"Point","max":200,"req":true}}}},"good":{"t":"obj","label":"Your standard","fields":{"label":{"t":"text","label":"Label","max":60},"heading":{"t":"text","label":"Heading","max":120},"items":{"t":"list","label":"Point","min":1,"max":10,"item":{"t":"text","label":"Point","max":200,"req":true}}}}}},"process":{"t":"obj","label":"How it works","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"title":{"t":"rich","label":"Heading","max":200},"steps":{"t":"list","label":"Step","min":1,"max":8,"item":{"t":"obj","label":"Step","fields":{"title":{"t":"text","label":"Title","max":80,"req":true},"body":{"t":"text","label":"Description","max":300}}}}}},"cta":{"t":"obj","label":"Enquiry section","fields":{"label":{"t":"text","label":"Small label above the heading","max":60},"heading":{"t":"rich","label":"Heading","max":200},"text":{"t":"text","label":"Text","max":500},"bullets":{"t":"list","label":"Point","min":0,"max":6,"item":{"t":"obj","label":"Point","fields":{"icon":{"t":"text","label":"Icon","max":8},"text":{"t":"text","label":"Text","max":160,"req":true},"href":{"t":"link","label":"Link address"}}}},"form_title":{"t":"text","label":"Form heading","max":80},"form_intro":{"t":"text","label":"Form introduction","max":300},"form_subject":{"t":"text","label":"Email subject line","max":120},"select_label":{"t":"text","label":"Dropdown label","max":80},"select_placeholder":{"t":"text","label":"Dropdown placeholder","max":80},"options":{"t":"list","label":"Dropdown option","min":1,"max":15,"item":{"t":"text","label":"Option","max":80,"req":true}},"brief_placeholder":{"t":"text","label":"Brief placeholder","max":160},"submit_label":{"t":"text","label":"Button text","max":40},"success_message":{"t":"text","label":"Success message","max":200},"error_message":{"t":"text","label":"Error message","max":200},"footnote":{"t":"text","label":"Small print","max":120}}},"detail":{"t":"obj","label":"Industry detail pages (shared text)","fields":{"back_label":{"t":"text","label":"Back link text","max":60},"eyebrow":{"t":"text","label":"Small label","max":40},"pillars_heading":{"t":"text","label":"Pillars heading","max":80},"why_title":{"t":"text","label":"Closing box heading","max":80},"why_text":{"t":"text","label":"Closing box text","max":400}}}}}'::jsonb
    else null
  end
$$;

create or replace function cms_private.validate_catalog(p_kind text, p jsonb)
returns void
language plpgsql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
declare spec jsonb := cms_private.catalog_spec(p_kind);
begin
  if spec is null then raise exception 'Unknown content kind: %', p_kind using errcode = '22023'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'The content is not valid.' using errcode = '22023'; end if;
  if pg_column_size(p) > 65536 then raise exception 'This content is too large (64 KB at most).' using errcode = '22023'; end if;
  perform cms_private.v_fields(p, spec -> 'fields', '');
end;
$$;

-- 3. Solutions ----------------------------------------------------------------------------------------------------
create table if not exists public.cms_solutions (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  kind          text not null default 'template' check (kind in ('template', 'custom')),
  card          jsonb not null default '{}'::jsonb check (jsonb_typeof(card) = 'object'),
  page          jsonb not null default '{}'::jsonb check (jsonb_typeof(page) = 'object'),
  display_order integer not null default 100 check (display_order between 0 and 9999),
  status        text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'unpublished', 'archived')),
  published_at  timestamptz,
  scheduled_at  timestamptz,
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid,
  updated_by    uuid,
  constraint cms_solutions_schedule_check check (status <> 'scheduled' or scheduled_at is not null)
);

create or replace function cms_private.validate_solution()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.validate_catalog('solution_card', new.card);
  if new.kind = 'template' then
    if new.slug = any (array['solutions', 'industries', 'blog', 'blog-posts', 'careers', 'code-of-conduct', 'contact', 'privacy-policy', 'report', 'team', 'p', 'admin', 'admin-legacy', 'api', 'industry-detail', 'healthcare-life-sciences', 'image-annotation', 'data-classification', 'assets', 'legacy']) then
      raise exception '"%" is already used by another page. Choose a different web address.', new.slug using errcode = '22023';
    end if;
    perform cms_private.validate_catalog('solution_page', new.page);
  elsif new.page <> '{}'::jsonb then
    raise exception 'A solution whose page is built in code cannot carry page content.' using errcode = '22023';
  end if;
  return new;
end;
$$;
drop trigger if exists cms_solutions_validate on public.cms_solutions;
create trigger cms_solutions_validate before insert or update on public.cms_solutions for each row execute function cms_private.validate_solution();

-- 4. Industries ---------------------------------------------------------------------------------------------------
create table if not exists public.cms_industries (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 80),
  show_card     boolean not null default true,
  card          jsonb not null default '{}'::jsonb check (jsonb_typeof(card) = 'object'),
  detail        jsonb not null default '{}'::jsonb check (jsonb_typeof(detail) = 'object'),
  display_order integer not null default 100 check (display_order between 0 and 9999),
  status        text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'unpublished', 'archived')),
  published_at  timestamptz,
  scheduled_at  timestamptz,
  archived_at   timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid,
  updated_by    uuid,
  constraint cms_industries_schedule_check check (status <> 'scheduled' or scheduled_at is not null)
);

create or replace function cms_private.validate_industry()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.validate_catalog('industry_card', new.card);
  perform cms_private.validate_catalog('industry_detail', new.detail);
  return new;
end;
$$;
drop trigger if exists cms_industries_validate on public.cms_industries;
create trigger cms_industries_validate before insert or update on public.cms_industries for each row execute function cms_private.validate_industry();

-- 5. Access, lifecycle triggers, registry -------------------------------------------------------------------------
create or replace function cms_private.touch_row()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  if tg_op = 'INSERT' and tg_table_name in ('cms_pages', 'cms_jobs', 'cms_solutions', 'cms_industries') then
    new.created_by := coalesce(new.created_by, auth.uid());
  end if;
  return new;
end;
$$;

create or replace function cms_private.resolve_content_table(p_table text)
returns text
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select case p_table
    when 'cms_pages' then 'cms_pages'
    when 'cms_jobs'  then 'cms_jobs'
    when 'cms_solutions' then 'cms_solutions'
    when 'cms_industries' then 'cms_industries'
    else null
  end
$$;

alter table public.cms_solutions enable row level security;
drop policy if exists cms_solutions_public_read on public.cms_solutions;
create policy cms_solutions_public_read on public.cms_solutions for select to anon, authenticated
  using (status = 'published' or (status = 'scheduled' and scheduled_at <= now()));
drop policy if exists cms_solutions_admin_all on public.cms_solutions;
create policy cms_solutions_admin_all on public.cms_solutions for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists require_aal2_for_mfa_roles on public.cms_solutions;
create policy require_aal2_for_mfa_roles on public.cms_solutions as restrictive for all to authenticated using (public.mfa_satisfied()) with check (public.mfa_satisfied());
revoke all on public.cms_solutions from anon, authenticated;
grant select on public.cms_solutions to anon;
grant select, insert, update, delete on public.cms_solutions to authenticated;
create index if not exists cms_solutions_status_order_idx on public.cms_solutions (status, display_order);
drop trigger if exists cms_solutions_lifecycle on public.cms_solutions;
create trigger cms_solutions_lifecycle before insert or update on public.cms_solutions for each row execute function cms_private.apply_lifecycle();
drop trigger if exists cms_solutions_touch on public.cms_solutions;
create trigger cms_solutions_touch before insert or update on public.cms_solutions for each row execute function cms_private.touch_row();

alter table public.cms_industries enable row level security;
drop policy if exists cms_industries_public_read on public.cms_industries;
create policy cms_industries_public_read on public.cms_industries for select to anon, authenticated
  using (status = 'published' or (status = 'scheduled' and scheduled_at <= now()));
drop policy if exists cms_industries_admin_all on public.cms_industries;
create policy cms_industries_admin_all on public.cms_industries for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists require_aal2_for_mfa_roles on public.cms_industries;
create policy require_aal2_for_mfa_roles on public.cms_industries as restrictive for all to authenticated using (public.mfa_satisfied()) with check (public.mfa_satisfied());
revoke all on public.cms_industries from anon, authenticated;
grant select on public.cms_industries to anon;
grant select, insert, update, delete on public.cms_industries to authenticated;
create index if not exists cms_industries_status_order_idx on public.cms_industries (status, display_order);
drop trigger if exists cms_industries_lifecycle on public.cms_industries;
create trigger cms_industries_lifecycle before insert or update on public.cms_industries for each row execute function cms_private.apply_lifecycle();
drop trigger if exists cms_industries_touch on public.cms_industries;
create trigger cms_industries_touch before insert or update on public.cms_industries for each row execute function cms_private.touch_row();

-- 6. The two page documents: same draft / publish machinery as the Phase 4 site settings -----------------------------------
create or replace function cms_private.validate_settings_row()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare base text := regexp_replace(new.key, '_draft$', '');
begin
  if base in ('site', 'navigation', 'footer', 'announcement') then
    perform cms_private.validate_setting(base, new.value);
    if new.key like '%\_draft' then new.is_public := false; end if;   -- a draft can never be public
  elsif base in ('page_solutions', 'page_industries') then
    perform cms_private.validate_catalog(base, new.value);
    if new.key like '%\_draft' then new.is_public := false; end if;
  end if;
  return new;
end;
$$;

create or replace function public.cms_publish_setting(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_draft jsonb; v_live jsonb;
begin
  perform cms_private.assert_cms_admin();
  if p_key not in ('site', 'navigation', 'footer', 'announcement', 'page_solutions', 'page_industries') then
    raise exception 'Unknown setting: %', p_key using errcode = '22023';
  end if;
  select value into v_draft from public.cms_settings where key = p_key || '_draft';
  if v_draft is null then
    raise exception 'There is no draft to publish.' using errcode = 'P0002';
  end if;
  if p_key in ('page_solutions', 'page_industries') then
    perform cms_private.validate_catalog(p_key, v_draft);
  else
    perform cms_private.validate_setting(p_key, v_draft);
  end if;

  select value into v_live from public.cms_settings where key = p_key;
  if v_live is not null then   -- keep what is being replaced, so it can be brought back
    insert into public.cms_revisions (content_type, content_key, content, action)
      values ('cms_settings', p_key, v_live, 'publish');
  end if;

  insert into public.cms_settings (key, value, is_public) values (p_key, v_draft, true)
    on conflict (key) do update set value = excluded.value, is_public = true;
  delete from public.cms_settings where key = p_key || '_draft';

  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_publish', 'cms_settings', p_key, 'Published ' || p_key || ' settings');
  return jsonb_build_object('key', p_key);
end;
$$;

create or replace function public.cms_discard_setting_draft(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.assert_cms_admin();
  if p_key not in ('site', 'navigation', 'footer', 'announcement', 'page_solutions', 'page_industries') then
    raise exception 'Unknown setting: %', p_key using errcode = '22023';
  end if;
  delete from public.cms_settings where key = p_key || '_draft';
  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_discard', 'cms_settings', p_key, 'Discarded ' || p_key || ' draft');
  return jsonb_build_object('key', p_key);
end;
$$;

-- 7. Seed: what the pages say today ---------------------------------------------------------------------------------
insert into public.cms_solutions (slug, kind, card, page, display_order, status)
  values ('image-annotation', 'custom', '{"icon":"📦","title":"Image Annotation","summary":"High-quality, human-verified image annotations for training computer vision models.","image":"/image-annotation/annotated_img 5.jpeg","image_alt":"Image annotation","badge":"Most popular"}'::jsonb, '{}'::jsonb, 10, 'published')
  on conflict (slug) do nothing;

insert into public.cms_solutions (slug, kind, card, page, display_order, status)
  values ('audio-annotation', 'template', '{"icon":"📖","title":"Audio Annotation","summary":"High-quality, human-verified audio annotations for training speech recognition and synthesis models.","image":"/audio annotation/audio-annotation-services.png","image_alt":"Audio annotation","badge":""}'::jsonb, '{"meta":{"title":"Audio Annotation — Diraflow","description":"Expert audio annotation services for AI training — speech transcription, speaker diarization, emotion detection, and audio event labeling with specialist linguists and audio engineers.","og_title":"Audio Annotation — Diraflow","og_description":""},"head":{"label":"Specialized expertise","title":"Audio <em>Annotation</em>","intro":"Precision speech transcription, speaker identification, emotion detection, and audio event labeling — from linguists and audio engineers with domain expertise."},"back_label":"← Back to Solutions","types":{"label":"Our annotation types","heading":"Complete <em>audio annotation</em> coverage","intro":"Eight specialized annotation types covering every audio AI use case — from transcription to speaker analysis and emotion detection.","items":[{"reverse":false,"title":"🎤 Speech Transcription & ASR","image":"/audio annotation/audio-speech-transcription.png","image_alt":"Speech transcription annotation","description":"Speech transcription converts audio speech into text with high accuracy. This annotation captures exact spoken content, handling accents, dialects, technical terminology, and contextual nuances. Our linguists transcribe with strict adherence to style guides, capturing punctuation, capitalization, and speaker intent to create training data for Automatic Speech Recognition (ASR) systems.","use_cases":"<strong>Common use cases:</strong> Transcription service training, meeting transcription systems, voice assistant development, accessibility caption generation, customer service call analysis, interview archival, and multilingual speech understanding."},{"reverse":true,"title":"👥 Speaker Diarization & Identification","image":"/audio annotation/audio-speaker-diarization.png","image_alt":"Speaker diarization annotation","description":"Speaker diarization segments audio to identify who spoke and when, while speaker identification classifies or verifies specific speakers. Annotators mark speaker transitions, identify overlapping speech, and assign speaker labels based on voice characteristics. Essential for understanding conversational dynamics, multi-party interactions, and building speaker-aware AI systems.","use_cases":"<strong>Common use cases:</strong> Meeting transcription with speaker attribution, conference call analysis, podcast segmentation, interview processing, biometric speaker authentication, dialogue system training, and forensic audio analysis."},{"reverse":false,"title":"😊 Emotion & Sentiment Detection","image":"/audio annotation/audio-emotion-sentiment.png","image_alt":"Emotion detection annotation","description":"Emotion detection annotates the emotional state conveyed in speech — joy, anger, sadness, frustration, neutrality, etc. Sentiment annotation captures overall speaker attitude (positive/negative/neutral). Our specialists identify emotional cues through tone, prosody, and speech patterns, providing ground truth for models learning emotional AI understanding and empathetic response systems.","use_cases":"<strong>Common use cases:</strong> Customer service sentiment analysis, mental health monitoring systems, chatbot emotion awareness training, content moderation for toxic tone detection, user experience research, and conversational AI personality development."},{"reverse":true,"title":"🔊 Audio Event Detection & Tagging","image":"/audio annotation/audio-event-detection.png","image_alt":"Audio event detection","description":"Audio event detection identifies and locates specific sounds within audio files — breaking glass, dog barks, door slams, music, applause, machinery sounds, etc. Annotators mark temporal boundaries and classify event types with high precision. Critical for environmental audio understanding, safety monitoring, and context-aware audio systems that must react to acoustic events.","use_cases":"<strong>Common use cases:</strong> Environmental sound classification, security system audio alerts, urban sound monitoring, wildlife acoustic monitoring, industrial equipment fault detection, emergency service dispatch automation, and accessibility ambient awareness systems."},{"reverse":false,"title":"🎵 Music & Genre Classification","image":"/audio annotation/audio-music-genre.png","image_alt":"Music genre classification","description":"Music classification assigns genre, mood, tempo, and instrument tags to audio tracks. Annotators categorize music across hierarchical taxonomies — from broad genres (rock, jazz, classical) to sub-genres and stylistic attributes. This enables music streaming platforms to build recommendation systems and content discovery engines that understand musical taxonomy.","use_cases":"<strong>Common use cases:</strong> Music streaming recommendation systems, DJ automation, playlist generation, music licensing and rights management, content ID systems, music discovery algorithms, and audio mood-based playlist curation."},{"reverse":true,"title":"🌍 Language Identification & Dialect","image":"/audio annotation/audio-language-identification.png","image_alt":"Language identification","description":"Language identification classifies which language is being spoken, while dialect annotation captures regional and national variations. Annotators tag language boundaries in multilingual audio, identify specific dialects (British English, Mexican Spanish, Mandarin, etc.), and note code-switching. Essential for multilingual speech systems, automatic routing, and culturally-aware AI applications.","use_cases":"<strong>Common use cases:</strong> Multilingual speech recognition routing, international customer service automation, language learning applications, linguistic research and corpus building, content moderation for non-English audio, and global voice interface localization."}]},"quality":{"label":"Why Diraflow","heading":"Audio annotation <em>precision</em> that<br/>powers speech AI","intro":"We employ linguists, audio engineers, and speech specialists who understand acoustic nuance and linguistic context. Rigorous quality checks ensure transcriptions, emotion labels, and event detection meet production standards.","bad":{"label":"❌ Commodity annotation","heading":"What you get elsewhere","items":["Generalist workers unfamiliar with linguistics or audio","Poor handling of accents, dialects, and technical terms","No inter-annotator agreement or consistency checks","Transcription errors, misclassifications, and low accuracy","No audit trails or quality reporting"]},"good":{"label":"✦ Diraflow standard","heading":"What you get with us","items":["Linguists and audio engineers with specialized expertise","Expert handling of multilingual, accent, and dialect variation","IAA monitoring and calibration on every project","High-accuracy transcription, classification, and event marking","Full audit trails, versioning, and detailed QA reports"]}},"cta":{"label":"Ready to start?","heading":"Tell us about <em>your project</em>","text":"Send us details about your audio annotation needs and we''ll provide a tailored proposal — scope, timeline, and pricing — within one business day.","bullets":[{"icon":"✉","text":"contact@diraflowai.com","href":"mailto:contact@diraflowai.com"},{"icon":"⏱","text":"Response within 1 business day","href":""},{"icon":"🔒","text":"NDAs signed before project discussion","href":""},{"icon":"🚀","text":"Projects start within 1–2 weeks","href":""}],"form_title":"Send us a brief","form_intro":"Include annotation type, audio duration, and timeline.","form_subject":"Audio Annotation Enquiry — Diraflow","select_label":"Annotation type *","select_placeholder":"Select annotation type…","options":["Speech Transcription","Speaker Diarization","Emotion & Sentiment Detection","Audio Event Detection","Music & Genre Classification","Language Identification","Accent & Speech Quality","Phonetic & Prosody","Multiple types"],"brief_placeholder":"Audio duration, domain, quality requirements…","submit_label":"Send enquiry →","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email contact@diraflowai.com","footnote":"No commitment required. We respond within one business day."}}'::jsonb, 20, 'published')
  on conflict (slug) do nothing;

insert into public.cms_solutions (slug, kind, card, page, display_order, status)
  values ('video-annotation', 'template', '{"icon":"🛡️","title":"Video Annotation","summary":"Comprehensive video annotations for training action recognition and object tracking models.","image":"/video annotation/video-annotation-services.png","image_alt":"Video annotation","badge":""}'::jsonb, '{"meta":{"title":"Video Annotation — Diraflow","description":"Expert video annotation services for AI training — object detection, action recognition, pose estimation, scene understanding, and temporal localization with computer vision specialists.","og_title":"Video Annotation — Diraflow","og_description":""},"head":{"label":"Specialized expertise","title":"Video <em>Annotation</em>","intro":"Precision object detection, action recognition, pose estimation, scene understanding, and temporal localization — from computer vision specialists with deep domain expertise."},"back_label":"← Back to Solutions","types":{"label":"Our annotation types","heading":"Complete <em>video annotation</em> coverage","intro":"Nine specialized annotation types covering every video AI use case — from object detection to action recognition and pose estimation.","items":[{"reverse":false,"title":"🎯 Object Detection & Bounding Boxes","image":"/video annotation/Object- detection.jpg","image_alt":"Object detection annotation","description":"Object detection locates and labels objects within video frames — people, vehicles, animals, products, etc. Annotators draw bounding boxes around each instance, classify object type, and handle occlusion and scale variation. This enables computer vision models to identify, track, and understand objects across real-world video streams for autonomous systems and visual search.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle perception, retail inventory monitoring, industrial quality inspection, wildlife tracking, security surveillance, sports analytics, and object-based video search systems."},{"reverse":true,"title":"🏃 Action & Activity Recognition","image":"/video annotation/activity-detection.webp","image_alt":"Action recognition annotation","description":"Action recognition identifies what people and objects are doing in video — walking, running, sitting, waving, throwing, swimming, etc. Annotators classify actions with temporal boundaries, capturing when actions start and end. Essential for understanding human behavior, workplace safety monitoring, sports performance analysis, and context-aware video understanding systems.","use_cases":"<strong>Common use cases:</strong> Workplace safety monitoring, sports video analysis, fitness tracking systems, crowd behavior analysis, surveillance anomaly detection, gesture recognition, and human-computer interaction training."},{"reverse":true,"title":"🤸 Keypoint & Pose Estimation","image":"/video annotation/keypoint-annotation.png","image_alt":"Pose estimation annotation","description":"Pose estimation marks skeletal keypoints on human bodies — head, joints, limbs — to capture body configuration and movement. Annotators precisely label anatomical landmarks across video frames, handling occlusion and complex postures. Enables motion capture, fitness coaching, dance analysis, rehabilitation monitoring, and sports biomechanics training at scale.","use_cases":"<strong>Common use cases:</strong> Motion capture for animation, fitness app form correction, physical therapy assessment, dance choreography analysis, sports performance improvement, virtual fitness coaching, and gesture-based interfaces."},{"reverse":false,"title":"🎨 Semantic Segmentation","image":"/video annotation/semantic-segmentation.png","image_alt":"Semantic segmentation annotation","description":"Semantic segmentation assigns class labels to every pixel in video frames — sky, road, building, vegetation, person, vehicle. Annotators perform pixel-level classification, creating precise masks that segment scenes into meaningful regions. Essential for autonomous driving perception, medical imaging analysis, and applications requiring dense, per-pixel understanding of visual content.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle road understanding, medical image segmentation, satellite image analysis, agricultural crop monitoring, background removal for video editing, and scene understanding for robotics."}]},"quality":{"label":"Why Diraflow","heading":"Video annotation <em>precision</em> that<br/>powers computer vision","intro":"We employ computer vision specialists, roboticists, and annotation engineers who understand visual nuance and technical annotation requirements. Rigorous quality checks ensure bounding boxes, segmentation masks, and labels meet production standards.","bad":{"label":"❌ Commodity annotation","heading":"What you get elsewhere","items":["Generalist workers unfamiliar with computer vision or domain requirements","Poor handling of occlusion, perspective, and complex scenarios","No inter-annotator agreement or consistency validation","Inaccurate bounding boxes, masks, and temporal boundaries","No audit trails or detailed quality reporting"]},"good":{"label":"✦ Diraflow standard","heading":"What you get with us","items":["Computer vision specialists with domain expertise and technical training","Expert handling of occlusion, perspective, and edge cases","IAA monitoring and calibration on every project","Pixel-perfect bounding boxes, segmentation, and temporal accuracy","Full audit trails, versioning, and detailed QA reports"]}},"cta":{"label":"Ready to start?","heading":"Tell us about <em>your project</em>","text":"Send us details about your video annotation needs and we''ll provide a tailored proposal — scope, timeline, and pricing — within one business day.","bullets":[{"icon":"✉","text":"contact@diraflowai.com","href":"mailto:contact@diraflowai.com"},{"icon":"⏱","text":"Response within 1 business day","href":""},{"icon":"🔒","text":"NDAs signed before project discussion","href":""},{"icon":"🚀","text":"Projects start within 1–2 weeks","href":""}],"form_title":"Send us a brief","form_intro":"Include annotation type, video duration, and timeline.","form_subject":"Video Annotation Enquiry — Diraflow","select_label":"Annotation type *","select_placeholder":"Select annotation type…","options":["Object Detection","Action Recognition","Scene Understanding","Pose Estimation","Semantic Segmentation","Instance Segmentation","Temporal Action Localization","Face Detection & Attributes","Video Captioning","Multiple types"],"brief_placeholder":"Video duration, resolution, domain, quality requirements…","submit_label":"Send enquiry →","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email contact@diraflowai.com","footnote":"No commitment required. We respond within one business day."}}'::jsonb, 30, 'published')
  on conflict (slug) do nothing;

insert into public.cms_solutions (slug, kind, card, page, display_order, status)
  values ('3d-lidar', 'template', '{"icon":"🔬","title":"3D & LiDAR Annotation Services","summary":"High-quality 3D and LiDAR point cloud annotations for training autonomous driving and robotics models.","image":"/3d annotation/lidar-annotation.png","image_alt":"3D & LiDAR annotation","badge":""}'::jsonb, '{"meta":{"title":"3D & LIDAR Annotation — Diraflow","description":"Expert 3D and LIDAR annotation services for AI training — point cloud annotation, 3D object detection, semantic segmentation, and autonomous vehicle perception with robotics specialists.","og_title":"3D & LIDAR Annotation — Diraflow","og_description":""},"head":{"label":"Specialized expertise","title":"3D & LIDAR <em>Annotation</em>","intro":"Precision 3D object detection, point cloud segmentation, LIDAR annotation, and sensor fusion — from roboticists and autonomous systems specialists with deep domain expertise."},"back_label":"← Back to Solutions","types":{"label":"Our annotation types","heading":"Complete <em>3D & LIDAR annotation</em> coverage","intro":"Nine specialized annotation types covering every 3D and LIDAR AI use case — from point cloud segmentation to autonomous vehicle perception.","items":[{"reverse":false,"title":"📦 3D Bounding Box Annotation","image":"/3d annotation/object detection.png","image_alt":"3D bounding box annotation","description":"3D bounding box annotation labels objects with precise 3D cuboid boundaries in point clouds and 3D scenes. Annotators mark object position, dimensions, and orientation in 3D space, handling occlusion, varying scales, and complex spatial relationships. Essential for autonomous vehicle perception, robotics, and 3D scene understanding systems requiring precise spatial object localization.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle object detection, robot navigation, 3D scene understanding, augmented reality object placement, drone perception systems, industrial inspection, and 3D object tracking."},{"reverse":true,"title":"☁️ LIDAR Point Cloud Segmentation","image":"/3d annotation/lidar-annotation.png","image_alt":"Point cloud segmentation","description":"Point cloud segmentation assigns semantic labels to individual 3D points — ground, vehicles, pedestrians, buildings, vegetation, etc. Annotators classify millions of points with precision, creating dense 3D scene understanding. Critical for autonomous driving, robotics, and LiDAR-based mapping systems that require comprehensive scene understanding at the point level.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle perception, 3D mapping and SLAM, robot navigation, urban scene understanding, drone data processing, industrial 3D scanning, and LIDAR-based surveillance."},{"reverse":false,"title":"🎯 LIDAR Object Detection & Tracking","image":"/3d annotation/point cloud tracking.png","image_alt":"LIDAR object detection","description":"LIDAR object detection identifies and locates objects in 3D point clouds with precise 3D boxes and trajectories. Annotators mark object boundaries, classify types, and maintain consistent IDs across temporal sequences for tracking. Enables autonomous vehicles and robots to detect, classify, and track moving objects with high accuracy in all weather conditions.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle perception, multi-object tracking, pedestrian detection, vehicle classification, weather-robust detection, robotics object tracking, and traffic monitoring systems."},{"reverse":true,"title":"🏗️ 3D Semantic Segmentation","image":"/3d annotation/3d semantic.jpg","image_alt":"3D semantic segmentation","description":"3D semantic segmentation labels all points in a scene with semantic classes — road, sidewalk, buildings, poles, vegetation, sky. Annotators classify dense point clouds with pixel-perfect accuracy, understanding the complete spatial environment. Essential for autonomous vehicles, 3D mapping, urban planning analysis, and applications requiring comprehensive scene understanding.","use_cases":"<strong>Common use cases:</strong> Autonomous driving scene understanding, 3D mapping and reconstruction, urban planning and analysis, building reconstruction, forestry mapping, geological surveys, and detailed environment modeling."},{"reverse":false,"title":"🔀 3D Instance Segmentation","image":"/3d annotation/3d instance.jpeg","image_alt":"3D instance segmentation","description":"3D instance segmentation separates individual objects in point clouds, assigning unique identifiers to each instance. Annotators distinguish between multiple vehicles, buildings, or items in the same scene, creating separate masks for each. Critical for multi-object understanding, autonomous systems that must track individual entities, and applications requiring fine-grained object-level analysis.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle multi-vehicle tracking, 3D object inventory systems, robot manipulation and grasping, warehouse automation, building component identification, and detailed scene understanding."},{"reverse":true,"title":"🛣️ Road & Lane Annotation","image":"/3d annotation/road and lane.png","image_alt":"Road and lane annotation","description":"Road and lane annotation marks road boundaries, lane markings, and drivable surfaces in 3D point clouds. Annotators identify lane divisions, road edges, intersections, and driving areas with high precision. Essential for autonomous vehicle navigation, path planning, and understanding road infrastructure at scale across diverse geographic regions and conditions.","use_cases":"<strong>Common use cases:</strong> Autonomous vehicle navigation, HD map creation, lane detection training, path planning systems, autonomous truck systems, traffic pattern analysis, and road maintenance planning."}]},"quality":{"label":"Why Diraflow","heading":"3D & LIDAR annotation <em>precision</em> that<br/>powers autonomous systems","intro":"We employ roboticists, autonomous systems engineers, and 3D geometry specialists who understand spatial relationships and LIDAR sensor characteristics. Rigorous quality checks ensure 3D boxes, point classifications, and multi-sensor alignments meet production standards.","bad":{"label":"❌ Commodity annotation","heading":"What you get elsewhere","items":["Generalist workers unfamiliar with 3D geometry or LIDAR data","Poor handling of occlusion, scale, and complex 3D relationships","No understanding of sensor characteristics or fusion requirements","Inaccurate 3D boxes, orientation, and temporal consistency","No audit trails or 3D quality verification"]},"good":{"label":"✦ Diraflow standard","heading":"What you get with us","items":["Roboticists and 3D geometry specialists with autonomous systems expertise","Expert handling of occlusion, scale, and complex 3D spatial relationships","Deep LIDAR sensor knowledge and multi-sensor fusion experience","Precise 3D boxes, orientation, and consistent temporal tracking","Full audit trails, 3D validation, and detailed sensor fusion QA"]}},"cta":{"label":"Ready to start?","heading":"Tell us about <em>your project</em>","text":"Send us details about your 3D and LIDAR annotation needs and we''ll provide a tailored proposal — scope, timeline, and pricing — within one business day.","bullets":[{"icon":"✉","text":"contact@diraflowai.com","href":"mailto:contact@diraflowai.com"},{"icon":"⏱","text":"Response within 1 business day","href":""},{"icon":"🔒","text":"NDAs signed before project discussion","href":""},{"icon":"🚀","text":"Projects start within 1–2 weeks","href":""}],"form_title":"Send us a brief","form_intro":"Include annotation type, data format, and timeline.","form_subject":"3D & LIDAR Annotation Enquiry — Diraflow","select_label":"Annotation type *","select_placeholder":"Select annotation type…","options":["3D Bounding Box","Point Cloud Segmentation","LIDAR Object Detection","3D Semantic Segmentation","3D Instance Segmentation","Road & Lane Annotation","3D Pose & Orientation","Multi-Sensor Fusion","LIDAR Intensity & Reflectivity","Multiple types"],"brief_placeholder":"Data format, point cloud size, scene complexity, quality requirements…","submit_label":"Send enquiry →","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email contact@diraflowai.com","footnote":"No commitment required. We respond within one business day."}}'::jsonb, 40, 'published')
  on conflict (slug) do nothing;

insert into public.cms_solutions (slug, kind, card, page, display_order, status)
  values ('nlp-annotation', 'template', '{"icon":"⚖️","title":"NLP Annotation","summary":"High-quality natural language processing annotations for training language models.","image":"/npl/nlp-named-entity-recognition.png","image_alt":"NLP annotation","badge":""}'::jsonb, '{"meta":{"title":"NLP Annotation — Diraflow","description":"Expert NLP annotation services for AI training — text classification, named entity recognition, sentiment analysis, intent detection, and dialogue annotation with linguistics specialists.","og_title":"NLP Annotation — Diraflow","og_description":""},"head":{"label":"Specialized expertise","title":"NLP <em>Annotation</em>","intro":"Power your AI with high-quality NLP annotation — text classification, named entity recognition, sentiment analysis, intent detection, and dialogue annotation from linguistics specialists."},"back_label":"← Back to Solutions","types":{"label":"Our annotation types","heading":"Complete <em>NLP annotation</em> coverage","intro":"Nine specialized annotation types covering every NLP AI use case — from text classification to conversational AI and content moderation.","items":[{"reverse":false,"title":"📂 Text Classification & Categorization","image":"/npl/nlp-text-classification.png","image_alt":"Text classification","description":"Text classification assigns topic, intent, priority, and domain labels to documents, emails, support tickets, and web content. Annotators categorize text with high accuracy, capturing thematic intent and business relevance. Essential for routing systems, content management, and applications requiring automatic text organization and relevance scoring.","use_cases":"<strong>Common use cases:</strong> Email spam filtering and routing, support ticket prioritization, content moderation and categorization, document classification, news topic tagging, sentiment-based routing, and business process automation."},{"reverse":true,"title":"🏷️ Named Entity Recognition (NER)","image":"/npl/nlp-named-entity-recognition.png","image_alt":"Named entity recognition","description":"Named entity recognition identifies and labels entities in text — people, locations, organizations, dates, products, medical terms, and financial instruments. Annotators mark entity boundaries and types with precision, handling ambiguous references and cross-domain contexts. Critical for information extraction, knowledge graph construction, and applications requiring detailed entity understanding.","use_cases":"<strong>Common use cases:</strong> Resume and job description parsing, biomedical entity extraction, financial document analysis, knowledge graph building, person and organization identification, product mention detection, and domain-specific information extraction."},{"reverse":false,"title":"😊 Sentiment & Emotion Analysis","image":"/npl/nlp-sentiment-emotion.png","image_alt":"Sentiment analysis","description":"Sentiment annotation captures polarity — positive, negative, neutral — and emotion tagging detects fine-grained emotional states from text. Annotators assess customer sentiment in reviews, social media, and feedback with nuance, capturing sarcasm, mixed sentiments, and domain-specific context. Essential for brand monitoring, customer satisfaction analysis, and applications requiring emotional intelligence.","use_cases":"<strong>Common use cases:</strong> Customer review sentiment scoring, social media brand monitoring, customer feedback analysis, product reputation management, employee sentiment tracking, market research analysis, and emotion-aware personalization systems."},{"reverse":false,"title":"💬 Conversation & Dialogue Annotation","image":"/npl/nlp-dialogue-annotation.png","image_alt":"Dialogue annotation","description":"Dialogue annotation captures multi-turn conversations with context tracking, speaker roles, intent sequences, and response quality evaluation. Annotators analyze conversational dynamics, coreference resolution, and discourse structure. Essential for conversational AI, dialogue system training, and applications requiring nuanced understanding of multi-party interactions.","use_cases":"<strong>Common use cases:</strong> Chatbot and dialogue system training, conversational AI evaluation, customer service interaction analysis, meeting transcription quality control, dialogue coherence assessment, and empathy-aware conversational agent development."},{"reverse":true,"title":"🛡️ Content Moderation & Toxicity Detection","image":"/npl/nlp-content-moderation.png","image_alt":"Content moderation","description":"Content moderation identifies harmful, offensive, or policy-violating language — hate speech, harassment, misinformation, explicit content. Annotators apply nuanced judgment, understanding context, culture, and intent. Essential for safe online platforms, spam detection, and applications requiring content quality and safety assurance.","use_cases":"<strong>Common use cases:</strong> Social media content filtering, toxicity and hate speech detection, harassment prevention, misinformation flagging, brand safety for advertising, platform policy enforcement, and online community safety systems."},{"reverse":false,"title":"🎤 Speech-to-Text & Keyphrase Extraction","image":"/npl/nlp-speech-to-text.png","image_alt":"Transcription & keyphrase","description":"Speech-to-text transcription converts audio to text with timestamps and speaker diarization support. Keyphrase and summary tagging highlights critical information from documents and transcripts. Annotators extract keyphrases, summaries, and highlights that capture essential meaning. Essential for searchable knowledge systems, meeting notes, and applications requiring information extraction and summarization.","use_cases":"<strong>Common use cases:</strong> Meeting and conference transcription, podcast transcription with speaker labels, interview documentation, document summarization for search, keyphrase extraction for tagging, research paper analysis, and information retrieval systems."}]},"quality":{"label":"Why Diraflow","heading":"NLP annotation <em>precision</em> that<br/>powers language AI","intro":"We employ linguists, content specialists, and NLP domain experts who understand semantic nuance, cultural context, and business requirements. Rigorous quality checks ensure annotations meet production standards and capture the linguistic depth required for advanced language models.","bad":{"label":"❌ Commodity annotation","heading":"What you get elsewhere","items":["Generalist workers unfamiliar with linguistics or domain context","Poor handling of nuance, sarcasm, and cultural references","No inter-annotator agreement or consistency validation","Shallow semantic understanding and missed edge cases","No audit trails or semantic quality verification"]},"good":{"label":"✦ Diraflow standard","heading":"What you get with us","items":["Linguists and domain experts with deep NLP and business knowledge","Expert handling of nuance, context, cultural references, and edge cases","IAA monitoring and calibration on every project","Deep semantic understanding with contextual and domain accuracy","Full audit trails, versioning, and detailed semantic QA reports"]}},"cta":{"label":"Ready to start?","heading":"Tell us about <em>your project</em>","text":"Send us details about your NLP annotation needs and we''ll provide a tailored proposal — scope, timeline, and pricing — within one business day.","bullets":[{"icon":"✉","text":"contact@diraflowai.com","href":"mailto:contact@diraflowai.com"},{"icon":"⏱","text":"Response within 1 business day","href":""},{"icon":"🔒","text":"NDAs signed before project discussion","href":""},{"icon":"🚀","text":"Projects start within 1–2 weeks","href":""}],"form_title":"Send us a brief","form_intro":"Include annotation type, text samples, and timeline.","form_subject":"NLP Annotation Enquiry — Diraflow","select_label":"Annotation type *","select_placeholder":"Select annotation type…","options":["Text Classification","Named Entity Recognition","Sentiment & Emotion Analysis","Intent Detection","Part-of-Speech & Syntax","Entity Relationship Extraction","Dialogue & Conversation","Content Moderation","Transcription & Keyphrase","Multiple types"],"brief_placeholder":"Text domain, dataset size, quality standards, timeline…","submit_label":"Send enquiry →","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email contact@diraflowai.com","footnote":"No commitment required. We respond within one business day."}}'::jsonb, 50, 'published')
  on conflict (slug) do nothing;

insert into public.cms_solutions (slug, kind, card, page, display_order, status)
  values ('data-classification', 'custom', '{"icon":"🌐","title":"Data Classification Services","summary":"Accurate and consistent data categorization for improved model performance.","image":"https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=800&q=80&auto=format&fit=crop","image_alt":"Data classification","badge":""}'::jsonb, '{}'::jsonb, 60, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('automotive', true, '{"icon":"🚗","title":"Automotive & Mobility","summary":"We build training data for ADAS, in-cabin monitoring, fleet intelligence, and autonomous mobility systems — with rich labels for road scenes, hazards, driver behavior, and vehicle decisions.","image":"https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=800&q=80&auto=format&fit=crop","image_alt":"Automotive and mobility AI","tags":["Vision","Perception"],"features":["Scene understanding and object detection for complex traffic environments","Multi-modal perception datasets combining vision, LiDAR, and telemetry","Edge-case annotation for weather, occlusion, and rare events","Driver monitoring and safety behavior classification","Fleet and mobility analytics datasets for operations teams"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Automotive & Mobility","intro":"Artificial intelligence is transforming the automotive industry by powering autonomous driving, advanced driver assistance systems (ADAS), predictive maintenance, and smart manufacturing. These innovations rely on accurately labeled sensor data to help AI systems understand complex driving environments.","image":"https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=1000&q=80&auto=format&fit=crop","accent":"#c8922a","accent_soft":"rgba(200,146,42,0.16)","bullets":["ADAS and perception datasets","Multi-modal vision, LiDAR, and telemetry labels","Harsh-weather and rare-event coverage"],"chips":["Vision","Perception","Safety"],"impact_title":"What good data unlocks","impact_text":"Better labels mean safer edge cases, faster model iteration, and more reliable autonomy in motion.","pillars":[{"heading":"Improve autonomous vehicle perception","text":"We create precisely annotated datasets that help autonomous vehicles accurately identify pedestrians, cyclists, vehicles, traffic signs, lane markings, road boundaries, and obstacles."},{"heading":"Accelerate AI model development","text":"Our scalable annotation teams and streamlined workflows reduce the time required to prepare training data while maintaining quality."},{"heading":"Enhance driver safety","text":"We support ADAS systems by providing reliable data that improves object detection, environmental awareness, and decision-making."},{"heading":"Maintain consistent data quality","text":"Every dataset undergoes comprehensive quality assurance and validation to ensure accuracy, consistency, and compliance."}]}'::jsonb, 10, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('healthcare', true, '{"icon":"🏥","title":"Healthcare & Life Sciences","summary":"Clinical reasoning, medical literature annotation, and drug discovery datasets — built with licensed medical professionals and researchers who understand the stakes of getting it wrong.","image":"https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=700&q=80&auto=format&fit=crop","image_alt":"Healthcare AI data","tags":["High-stakes","Clinical"],"features":["Clinical reasoning chains annotated by licensed physicians and nurses","Medical QA datasets across specialties like oncology, cardiology, and neurology","Drug interaction, pharmacology, and biomedical literature annotation","Medical imaging description and radiology report datasets","Patient communication and triage dialogue corpora"],"link":"/healthcare-life-sciences","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Healthcare & Life Sciences","intro":"We support clinical AI, biomedical research, and digital health with expert-reviewed datasets that reflect real medical reasoning, safety requirements, and the pace of modern care.","image":"https://images.unsplash.com/photo-1576091160550-2173dba999ef?w=1000&q=80&auto=format&fit=crop","accent":"#2f6f7a","accent_soft":"rgba(47,111,122,0.16)","bullets":["Licensed medical expertise","Clinical QA and triage workflows","Biomedical research support"],"chips":["Clinical","Research","Compliance"],"impact_title":"Why healthcare data must be precise","impact_text":"In medical workflows, the cost of ambiguity is high, so every label must be grounded in context and review.","pillars":[{"heading":"Clinical reasoning","text":"Annotation workflows built with licensed medical professionals for diagnosis, triage, and patient support tasks."},{"heading":"Biomedical research","text":"Data for literature review, pharmacology, drug discovery, and scientific QA."},{"heading":"Patient safety","text":"We support review processes that align with evolving clinical needs, documentation practice, and operational realities."},{"heading":"Scalable quality","text":"Specialist review teams help maintain consistency across large multi-stage healthcare datasets."}]}'::jsonb, 20, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('retail', true, '{"icon":"🛍️","title":"Retail & E-commerce","summary":"We support retail teams with product understanding, customer support data, merchandising insights, and search relevance training — helping AI systems better serve shoppers and operators.","image":"https://images.unsplash.com/photo-1677442135703-1787eea5ce01?w=800&q=80&auto=format&fit=crop","image_alt":"Retail and e-commerce AI","tags":["Commerce","Customer experience"],"features":["Product categorisation and attribute extraction datasets","Search relevance and recommendation tuning data","Customer support and returns reasoning conversations","Pricing, inventory, and merchandising decision datasets","Personalisation and sentiment annotation for shopper journeys"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Retail & E-commerce","intro":"Artificial intelligence is helping retailers deliver personalized shopping experiences, improve inventory management, optimize supply chains, and better understand customer behavior. High-quality training data is essential for building AI systems that drive these innovations.","image":"https://images.unsplash.com/photo-1512436991641-6745cdb1723f?w=1000&q=80&auto=format&fit=crop","accent":"#a56d2d","accent_soft":"rgba(165,109,45,0.15)","bullets":["Product understanding and search relevance","Customer support and merchandising data","Personalization and recommendation workflows"],"chips":["Commerce","CX","Search"],"impact_title":"What good data unlocks","impact_text":"Cleaner product understanding enables better discovery, less friction, and stronger conversion journeys.","pillars":[{"heading":"Enhance customer personalization","text":"We prepare structured datasets that help AI systems better understand customer preferences and behaviors."},{"heading":"Improve inventory visibility","text":"Our annotation services support intelligent inventory management systems that provide better stock visibility."},{"heading":"Increase operational efficiency","text":"By delivering reliable training data, we help retailers automate repetitive tasks and streamline operations."},{"heading":"Strengthen visual recognition systems","text":"We create datasets that enable AI models to identify products, organize merchandise, and improve search."}]}'::jsonb, 30, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('agriculture', true, '{"icon":"🌾","title":"Agriculture","summary":"We create datasets for crop monitoring, precision farming, pest detection, and field operations — helping AI systems interpret agricultural environments with high accuracy.","image":"https://images.unsplash.com/photo-1589829545856-d10d557cf95f?w=700&q=80&auto=format&fit=crop","image_alt":"Agriculture AI data","tags":["Field data","Vision"],"features":["Crop health and disease classification datasets","Satellite and drone imagery annotation for field analysis","Weed, soil, and irrigation condition labelling","Harvest and farm operation workflow annotation","Supply chain and yield prediction support data"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Agriculture","intro":"Agriculture is increasingly adopting artificial intelligence to improve productivity, sustainability, and resource management. AI-powered solutions help farmers monitor crops, detect diseases, optimize irrigation, and increase yields through data-driven decision-making.","image":"https://images.unsplash.com/photo-1464226184884-fa280b87c399?w=1000&q=80&auto=format&fit=crop","accent":"#5b7a2d","accent_soft":"rgba(91,122,45,0.15)","bullets":["Crop health and disease labels","Drone and satellite image annotation","Field operations and yield support"],"chips":["Field data","Vision","Sustainability"],"impact_title":"What good data unlocks","impact_text":"Better field labels help teams act earlier and use resources more efficiently in complex environments.","pillars":[{"heading":"Improve crop monitoring","text":"We develop high-quality annotated datasets that help AI systems monitor crop growth and identify issues."},{"heading":"Enable early disease detection","text":"Our datasets allow AI models to recognize signs of crop diseases and pest infestations earlier."},{"heading":"Support sustainable farming","text":"We enable AI solutions that optimize water, fertilizer, and resource use while minimizing environmental impact."},{"heading":"Enhance decision-making","text":"We help organizations build AI systems that surface useful agricultural insights from imagery and sensors."}]}'::jsonb, 40, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('logistics', true, '{"icon":"🚚","title":"Logistics & Supply Chain","summary":"From warehouse operations to route planning and shipment coordination, we build data that helps logistics AI reason about moving goods more reliably across complex networks.","image":"https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=700&q=80&auto=format&fit=crop","image_alt":"Logistics and supply chain AI data","tags":["Operations","Planning"],"features":["Route optimisation and delivery planning datasets","Warehouse task and asset tracking annotation","Demand forecasting and inventory decision data","Freight document classification and exception handling","Operational incident and escalation reasoning corpora"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Logistics & Supply Chain","intro":"Artificial intelligence is transforming logistics by improving warehouse automation, inventory management, route optimization, and shipment tracking. Reliable datasets are essential for creating intelligent supply chain solutions that operate efficiently at scale.","image":"https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?w=1000&q=80&auto=format&fit=crop","accent":"#4c6b8a","accent_soft":"rgba(76,107,138,0.16)","bullets":["Warehouse and asset tracking labels","Route planning and exception analysis","Demand and fulfillment support"],"chips":["Operations","Planning","Visibility"],"impact_title":"What good data unlocks","impact_text":"Clear operational labels turn complex movement data into faster, more dependable logistics decisions.","pillars":[{"heading":"Improve warehouse automation","text":"We prepare datasets that enable AI systems to recognize packages, products, and storage locations."},{"heading":"Enhance inventory management","text":"Our annotation services support AI solutions that maintain accurate inventory records and planning."},{"heading":"Optimize logistics operations","text":"Reliable training data enables intelligent systems to improve routing and resource allocation."},{"heading":"Increase shipment visibility","text":"We help organizations monitor shipments and assets more reliably in real time."}]}'::jsonb, 50, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('manufacturing', true, '{"icon":"🏭","title":"Manufacturing","summary":"We support industrial AI with quality inspection, predictive maintenance, robotics, and process documentation data that mirrors the realities of factory floors and production lines.","image":"https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=700&q=80&auto=format&fit=crop","image_alt":"Manufacturing AI data","tags":["Industrial","Quality"],"features":["Visual defect detection and quality assurance datasets","Predictive maintenance and failure mode annotation","Robotics perception and assembly workflow data","Standard operating procedure and SOP reasoning corpora","Safety compliance and incident review datasets"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Manufacturing","intro":"Manufacturers are embracing AI to improve production efficiency, automate quality inspections, monitor equipment, and reduce downtime. High-quality annotated datasets are essential for building reliable industrial AI solutions.","image":"https://images.unsplash.com/photo-1581092160562-40aa08e78837?w=1000&q=80&auto=format&fit=crop","accent":"#7b4c2d","accent_soft":"rgba(123,76,45,0.15)","bullets":["Visual defect detection","Predictive maintenance labels","Process and safety review data"],"chips":["Industrial","Quality","Ops"],"impact_title":"What good data unlocks","impact_text":"Better industrial labels reduce waste, speed up inspection, and help teams act before equipment fails.","pillars":[{"heading":"Improve quality inspection","text":"We prepare detailed datasets that enable AI systems to detect product defects quickly and accurately."},{"heading":"Reduce equipment downtime","text":"Our annotation services support predictive maintenance solutions that catch issues before they become costly."},{"heading":"Optimize production processes","text":"Reliable AI datasets improve workflow efficiency and reduce output variation."},{"heading":"Enhance workplace safety","text":"We help organizations develop AI systems that monitor industrial environments and support safer conditions."}]}'::jsonb, 60, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('finance', true, '{"icon":"💳","title":"Financial Services & Insurance","summary":"We create high-precision data for fraud detection, underwriting, claims handling, and compliance workflows — giving financial AI systems the context they need to make defensible decisions.","image":"https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=700&q=80&auto=format&fit=crop","image_alt":"Financial services AI","tags":["Compliance","Risk"],"features":["Fraud, anomaly, and claims triage annotation","Underwriting and policy document understanding datasets","Risk assessment and scenario reasoning data","Compliance and regulatory document classification","Customer support and dispute resolution dialogue data"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Financial Services & Insurance","intro":"Financial institutions are increasingly adopting AI to improve fraud detection, automate document processing, assess risk, and enhance customer experiences. Reliable data is essential for developing secure and accurate financial AI systems.","image":"https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1000&q=80&auto=format&fit=crop","accent":"#55698b","accent_soft":"rgba(85,105,139,0.16)","bullets":["Fraud and anomaly labeling","Claims and underwriting support","Compliance and dispute workflows"],"chips":["Risk","Compliance","Finance"],"impact_title":"What good data unlocks","impact_text":"Well-structured labels help risk systems operate with more confidence and less manual review.","pillars":[{"heading":"Strengthen fraud detection","text":"We create structured datasets that help AI systems identify suspicious transactions more accurately."},{"heading":"Accelerate document processing","text":"Our annotation services improve AI-powered document automation and operational efficiency."},{"heading":"Improve risk assessment","text":"Reliable training data enables financial institutions to evaluate risks more effectively."},{"heading":"Support regulatory compliance","text":"Our quality assurance processes help maintain consistency in regulated environments."}]}'::jsonb, 70, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('government', true, '{"icon":"🏛️","title":"Government & Smart Cities","summary":"We support public-sector AI with civic service data, policy understanding, infrastructure monitoring, and urban planning datasets tuned for real governance needs.","image":"https://images.unsplash.com/photo-1503676260728-1c00da094a0b?w=700&q=80&auto=format&fit=crop","image_alt":"Government and smart cities AI","tags":["Public sector","Urban systems"],"features":["Public service and permit processing datasets","Civic document classification and policy reasoning","Urban mobility and infrastructure monitoring data","Resident communication and multilingual public support data","Safety, planning, and emergency response annotation"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Government & Smart Cities","intro":"Governments and municipalities are embracing artificial intelligence to improve transportation systems, enhance public safety, optimize infrastructure management, and deliver more efficient public services.","image":"https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1000&q=80&auto=format&fit=crop","accent":"#3f6c67","accent_soft":"rgba(63,108,103,0.15)","bullets":["Infrastructure monitoring data","Civic service and policy reasoning","Urban mobility and public safety support"],"chips":["Public sector","Cities","Civic AI"],"impact_title":"What good data unlocks","impact_text":"Well-curated civic data helps public institutions respond faster and plan with more confidence.","pillars":[{"heading":"Improve infrastructure management","text":"We prepare datasets that enable AI systems to monitor roads, bridges, and public facilities."},{"heading":"Enhance public safety","text":"Our annotation services support AI applications that improve situational awareness and emergency response."},{"heading":"Enable smarter urban planning","text":"We transform imagery and geospatial information into structured datasets for city planning."},{"heading":"Increase operational efficiency","text":"We help automate public-sector workflows and reduce manual processing burdens."}]}'::jsonb, 80, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('security', true, '{"icon":"🔒","title":"Security & Surveillance","summary":"We deliver data for threat detection, surveillance review, incident triage, and access-control systems — designed for high-sensitivity environments where precision is critical.","image":"https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=700&q=80&auto=format&fit=crop","image_alt":"Security and surveillance AI","tags":["Safety","Monitoring"],"features":["Video and image annotation for threat and anomaly detection","Incident review and escalation classification datasets","Access-control and person-of-interest detection labels","Safety event and policy-violation reasoning data","Operational monitoring datasets for command centers"],"link":"","dark":false,"cta_label":"Get a quote →","show_email":false}'::jsonb, '{"title":"Security & Surveillance","intro":"As security challenges continue to evolve, organizations are increasingly relying on artificial intelligence to improve surveillance, detect threats, monitor facilities, and enhance public safety.","image":"https://images.unsplash.com/photo-1517048676732-d65bc937f952?w=1000&q=80&auto=format&fit=crop","accent":"#6e4c5d","accent_soft":"rgba(110,76,93,0.15)","bullets":["Threat and anomaly detection labels","Person and object recognition data","Operational monitoring and review datasets"],"chips":["Safety","Monitoring","High stakes"],"impact_title":"What good data unlocks","impact_text":"Clearer labels reduce false positives and help security teams act with greater confidence.","pillars":[{"heading":"Improve threat detection","text":"We create high-quality datasets that enable AI systems to identify potential security threats."},{"heading":"Enhance object recognition","text":"Our annotation specialists prepare precise datasets for people, vehicles, and equipment."},{"heading":"Support real-time monitoring","text":"Reliable training data helps AI systems analyze live video streams more effectively."},{"heading":"Reduce false positives","text":"Rigorous QA improves AI accuracy and reduces unnecessary alerts."}]}'::jsonb, 90, 'published')
  on conflict (slug) do nothing;

insert into public.cms_industries (slug, show_card, card, detail, display_order, status)
  values ('media', true, '{"icon":"🎬","title":"Media & Entertainment","summary":"We help media companies improve discovery, moderation, localisation, and audience experience with data that reflects how content is actually consumed and judged across platforms.","image":"https://images.unsplash.com/photo-1535378917042-10a22c95931a?w=700&q=80&auto=format&fit=crop","image_alt":"Media and entertainment AI data","tags":["Content","Engagement"],"features":["Content moderation and safety annotation for user-generated media","Recommendation and personalisation training datasets","Localization, captioning, and cultural context review","Audience sentiment and engagement quality data","Creator tooling and metadata enrichment support"],"link":"","dark":true,"cta_label":"Start a conversation →","show_email":true}'::jsonb, '{"title":"Media & Entertainment","intro":"Artificial intelligence is transforming the media and entertainment industry by enabling intelligent content moderation, personalized recommendations, automated captioning, audience analytics, and multimedia search.","image":"https://images.unsplash.com/photo-1485846234645-a62644f84728?w=1000&q=80&auto=format&fit=crop","accent":"#8f4b6b","accent_soft":"rgba(143,75,107,0.15)","bullets":["Content moderation and safety labels","Recommendation and discovery data","Captioning and localization support"],"chips":["Content","Engagement","Multimedia"],"impact_title":"What good data unlocks","impact_text":"Better media labels create more relevant discovery, stronger moderation, and richer audience experiences.","pillars":[{"heading":"Improve content discovery","text":"We prepare structured datasets that enable AI recommendation systems to better understand user preferences."},{"heading":"Enhance content moderation","text":"Our annotation services support safer digital platforms and healthier online communities."},{"heading":"Support multimedia intelligence","text":"We create image, video, audio, and text datasets for deeper insights and automation."},{"heading":"Increase accessibility","text":"Our data preparation services support captioning, transcription, translation, and speech recognition."}]}'::jsonb, 100, 'published')
  on conflict (slug) do nothing;

insert into public.cms_settings (key, value, is_public) values ('page_solutions', '{"head":{"label":"What we build","title":"Our <em>Solutions</em>","intro":"High-complexity, expert-generated datasets purpose-built for frontier model training and evaluation. We go far beyond commodity crowdsourcing."},"list":{"label":"Our full suite","heading":"Everything you need to train <em>frontier models</em>","intro":"Seven specialised solutions covering every stage of model development — from pre-training to safety evaluation.","card_link_label":"See more details"},"quality":{"label":"The Diraflow difference","heading":"Why our data <em>outperforms</em><br/>the alternatives","intro":"Across every solution we offer, the same quality principles apply — because the gap between average and exceptional training data compounds over every future model generation.","bad":{"label":"❌ Commodity data providers","heading":"What you get elsewhere","items":["Generalist crowdworkers with no domain knowledge","No calibration or consistency enforcement","Volume-first mentality — quality as an afterthought","Recycled or semi-synthetic content passed off as original","No audit trails, no versioning, no transparency"]},"good":{"label":"✦ Diraflow standard","heading":"What you get with us","items":["Vetted domain experts — PhDs, researchers, senior practitioners","IAA monitoring and calibration tasks on every project","Quality-first: we decline work we can''t do exceptionally well","Original, human-generated content — zero AI fill-in, ever","Full audit trails, version control, and transparent QA reports"]}},"cta":{"label":"Ready to start?","heading":"Tell us about <em>your project</em>","text":"Send us a brief and we''ll come back with a tailored proposal — scope, timeline, and pricing — within one business day.","bullets":[{"icon":"✉","text":"contact@diraflowai.com","href":"mailto:contact@diraflowai.com"},{"icon":"⏱","text":"Response within 1 business day","href":""},{"icon":"🔒","text":"NDAs signed before any project discussion","href":""},{"icon":"🚀","text":"Most projects begin within 1–2 weeks of scope agreement","href":""}],"form_title":"Send us a brief","form_intro":"Include your use case, volume, and timeline.","form_subject":"Solutions Page Enquiry — Diraflow","select_label":"Which solution? *","select_placeholder":"Select a solution…","options":["Environment Generation","Agentic Training Datasets","Red-Teaming & Safety","STEM & Scientific Data","RLHF & Preference Data","Multilingual Data","Custom Engagement","Not sure yet — help me decide"],"brief_placeholder":"Use case, task type, volume, timeline…","submit_label":"Send enquiry →","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email contact@diraflowai.com","footnote":"No commitment required. We respond within one business day."}}'::jsonb, true)
  on conflict (key) do nothing;

insert into public.cms_settings (key, value, is_public) values ('page_industries', '{"head":{"label":"Who we serve","title":"Built for <em>every frontier</em>","intro":"Our data solutions adapt to the specific demands of your domain — whether you''re building consumer AI, enterprise agents, or foundational research models. Every industry has unique data requirements, and we build for all of them."},"stats":[{"value":"10+","label":"Industries served","sub":"From healthcare to cybersecurity"},{"value":"40+","label":"Countries","sub":"Active contributors worldwide"},{"value":"30+","label":"Languages","sub":"Native-speaker coverage"},{"value":"100%","label":"Human-generated","sub":"Zero AI fill-in, ever"}],"cards":{"quote_label":"Get a quote →","more_label":"See more details","email_prefix":"Or email","email":"contact@diraflowai.com"},"difference":{"label":"The Diraflow difference","title":"Domain expertise <em>isn''t optional</em>","intro":"Generic crowdworkers produce generic data. In high-stakes domains, that''s not just suboptimal — it''s dangerous. Every industry we serve gets contributors who actually work in that field.","bad":{"label":"❌ Generic data providers","heading":"What you get elsewhere","items":["Non-specialist annotators guessing at domain terminology","No credential verification — anyone can annotate medical data","Surface-level accuracy that hides deep domain errors","No understanding of professional standards, ethics, or norms","One-size-fits-all QA that misses domain-specific failure modes"]},"good":{"label":"✦ Diraflow standard","heading":"What you get with us","items":["Verified domain experts — licensed practitioners, PhDs, researchers","Credential review and domain knowledge testing before project start","Contributors who catch errors a generalist would never notice","Understanding of professional norms, regulatory context, and edge cases","Domain-specific QA rubrics built with your team''s input"]}},"process":{"label":"How it works","title":"From your domain <em>to your dataset</em>","steps":[{"title":"You describe your domain","body":"Tell us your field, model goals, quality bar, and any regulatory requirements"},{"title":"We match experts","body":"Hand-picked contributors from our vetted network with verified credentials in your domain"},{"title":"Pilot batch","body":"Small test batch reviewed together — calibrate and iterate before full production"},{"title":"Production & QA","body":"Full-scale with multi-layer review, IAA tracking, and weekly progress reports"},{"title":"Delivery","body":"Versioned, documented datasets delivered in your preferred format with full audit trails"}]},"cta":{"label":"Ready to build?","heading":"Tell us about <em>your domain</em>","text":"Send us a brief and we''ll come back with a tailored proposal — matched contributors, scope, timeline, and pricing — within one business day.","bullets":[{"icon":"✉","text":"contact@diraflowai.com","href":"mailto:contact@diraflowai.com"},{"icon":"⏱","text":"Response within 1 business day","href":""},{"icon":"🔒","text":"NDAs signed before any project discussion","href":""},{"icon":"👥","text":"Dedicated project manager assigned from day one","href":""}],"form_title":"Send us a brief","form_intro":"Include your industry, use case, and timeline.","form_subject":"Industries Page Enquiry — Diraflow","select_label":"Your industry *","select_placeholder":"Select your industry…","options":["Software Engineering AI","Healthcare & Life Sciences","Legal & Compliance","Finance & Economics","Cybersecurity","Multilingual AI","Education & EdTech","Autonomous Systems","AI Safety Research","Other / Not listed"],"brief_placeholder":"Describe your data challenge, use case, volume, and timeline…","submit_label":"Send enquiry →","success_message":"✓ Brief received! We''ll be in touch within one business day.","error_message":"Something went wrong — please email contact@diraflowai.com","footnote":"No commitment required. We respond within one business day."},"detail":{"back_label":"← Back to industries","eyebrow":"Industry detail","pillars_heading":"How we create value","why_title":"Why this work matters","why_text":"Great AI depends on great context. Our annotation pipelines preserve nuance, reduce ambiguity, and make high-stakes use cases genuinely dependable."}}'::jsonb, true)
  on conflict (key) do nothing;

commit;
