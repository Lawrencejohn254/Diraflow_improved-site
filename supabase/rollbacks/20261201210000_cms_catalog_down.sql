-- Rolls back 20261201210000_cms_catalog.sql.
-- WARNING: deletes the cms_solutions and cms_industries tables (all solutions and industries managed in the CMS) and the two page documents.
-- The website keeps working: it falls back to its built-in content when these are missing.
begin;
drop table if exists public.cms_solutions;
drop table if exists public.cms_industries;
drop function if exists cms_private.validate_solution();
drop function if exists cms_private.validate_industry();
delete from public.cms_settings where key in ('page_solutions', 'page_industries', 'page_solutions_draft', 'page_industries_draft');
delete from public.cms_revisions where content_type in ('cms_solutions', 'cms_industries') or (content_type = 'cms_settings' and content_key in ('page_solutions', 'page_industries'));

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
  if p_key not in ('site', 'navigation', 'footer', 'announcement') then
    raise exception 'Unknown setting: %', p_key using errcode = '22023';
  end if;
  select value into v_draft from public.cms_settings where key = p_key || '_draft';
  if v_draft is null then
    raise exception 'There is no draft to publish.' using errcode = 'P0002';
  end if;
  perform cms_private.validate_setting(p_key, v_draft);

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
  if p_key not in ('site', 'navigation', 'footer', 'announcement') then
    raise exception 'Unknown setting: %', p_key using errcode = '22023';
  end if;
  delete from public.cms_settings where key = p_key || '_draft';
  insert into public.activity_log (team_member_id, action_type, related_table, related_id, detail)
    values (auth.uid(), 'cms_discard', 'cms_settings', p_key, 'Discarded ' || p_key || ' draft');
  return jsonb_build_object('key', p_key);
end;
$$;

create or replace function cms_private.safe_asset_url(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog, cms_private, pg_temp
as $$
  select cms_private.safe_url(u) and (u ~ '^/' or u ~* '^https://')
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

drop function if exists cms_private.validate_catalog(text, jsonb);
drop function if exists cms_private.catalog_spec(text);
drop function if exists cms_private.safe_color(text);
commit;
