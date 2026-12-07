-- ============================================================================
-- CMS Phase 4: global site content (brand + contact, navigation, footer, announcement banner)
--
-- REQUIRES Phase 2 (20261201090000). Uses the existing public.cms_settings table (key / json value / is_public).
--   * Live values:  keys  site, navigation, footer, announcement           (is_public = true)
--   * Drafts:       keys  site_draft, navigation_draft, ...                (never public)
--   * Publishing copies a draft over the live value in one step, snapshots what it replaced in cms_revisions,
--     and writes the audit trail.
--   * Every value is validated in the database (links cannot be javascript: / data: URLs, lengths are capped, ...),
--     so a bad value cannot reach the public site even if someone bypasses the admin screen.
--   * The live rows are seeded with exactly what the site shows today.
--
-- Rollback: supabase/rollbacks/20261201150000_cms_site_settings_down.sql
-- ============================================================================

begin;

-- 1. Validation helpers ----------------------------------------------------------------------------------------
create or replace function cms_private.safe_url(u text)
returns boolean
language sql
immutable
set search_path = pg_catalog, pg_temp
as $$
  select u is not null
     and char_length(u) between 1 and 500
     and u !~ '[[:space:][:cntrl:]\\]'
     and (   (u ~ '^/' and u !~ '^//')
          or u ~ '^#[A-Za-z0-9_-]+$'
          or u ~* '^https://[^/[:space:]]+'
          or u ~* '^mailto:[^[:space:]@]+@[^[:space:]@]+$'
          or u ~ '^tel:[+0-9().-]{3,30}$')
$$;

create or replace function cms_private.s_text(o jsonb, f text, label text, maxlen int, required boolean default false)
returns void
language plpgsql
immutable
set search_path = pg_catalog, pg_temp
as $$
declare t jsonb := o -> f;
begin
  if t is null or jsonb_typeof(t) = 'null' then
    if required then raise exception '% is required.', label using errcode = '22023'; end if;
    return;
  end if;
  if jsonb_typeof(t) <> 'string' then raise exception '% must be text.', label using errcode = '22023'; end if;
  if required and btrim(t #>> '{}') = '' then raise exception '% is required.', label using errcode = '22023'; end if;
  if char_length(t #>> '{}') > maxlen then raise exception '% must be % characters or fewer.', label, maxlen using errcode = '22023'; end if;
end;
$$;

create or replace function cms_private.s_bool(o jsonb, f text, label text)
returns void
language plpgsql
immutable
set search_path = pg_catalog, pg_temp
as $$
declare t jsonb := o -> f;
begin
  if t is not null and jsonb_typeof(t) not in ('null', 'boolean') then
    raise exception '% must be on or off.', label using errcode = '22023';
  end if;
end;
$$;

create or replace function cms_private.s_url(o jsonb, f text, label text, required boolean)
returns void
language plpgsql
immutable
set search_path = pg_catalog, pg_temp
as $$
declare t jsonb := o -> f;
begin
  if t is null or jsonb_typeof(t) = 'null' or t = '""'::jsonb then
    if required then raise exception '% is required.', label using errcode = '22023'; end if;
    return;
  end if;
  if jsonb_typeof(t) <> 'string' or not cms_private.safe_url(t #>> '{}') then
    raise exception '% must start with / or https:// (or be a #anchor, mailto: or tel: link).', label using errcode = '22023';
  end if;
end;
$$;

create or replace function cms_private.s_links(arr jsonb, label text, maxn int)
returns void
language plpgsql
immutable
set search_path = pg_catalog, pg_temp
as $$
declare l jsonb; i int := 0;
begin
  if arr is null or jsonb_typeof(arr) = 'null' then return; end if;
  if jsonb_typeof(arr) <> 'array' then raise exception '% must be a list.', label using errcode = '22023'; end if;
  if jsonb_array_length(arr) > maxn then raise exception '%: at most % links.', label, maxn using errcode = '22023'; end if;
  for l in select e from jsonb_array_elements(arr) e loop
    i := i + 1;
    if jsonb_typeof(l) <> 'object' then raise exception '% link % is not valid.', label, i using errcode = '22023'; end if;
    perform cms_private.s_text(l, 'label', label || ' link ' || i || ' text', 40, true);
    perform cms_private.s_url(l, 'href', label || ' link ' || i || ' address', true);
    perform cms_private.s_text(l, 'icon', label || ' link ' || i || ' icon', 8);
    perform cms_private.s_bool(l, 'new_tab', label || ' link ' || i || ' new tab setting');
    perform cms_private.s_bool(l, 'visible', label || ' link ' || i || ' visibility');
  end loop;
end;
$$;

create or replace function cms_private.validate_setting(p_key text, v jsonb)
returns void
language plpgsql
immutable
set search_path = pg_catalog, pg_temp
as $$
declare
  x jsonb; i int; col jsonb; seen text[] := '{}'; ts timestamptz; te timestamptz;
begin
  if v is null or jsonb_typeof(v) <> 'object' then
    raise exception 'The settings are not valid.' using errcode = '22023';
  end if;

  if p_key = 'site' then
    perform cms_private.s_text(v, 'name', 'Site name', 80, true);
    perform cms_private.s_text(v, 'tagline', 'Tagline', 120);
    perform cms_private.s_text(v, 'logo_url', 'Logo', 500, true);
    perform cms_private.s_text(v, 'logo_alt', 'Logo description', 120);
    perform cms_private.s_text(v, 'contact_email', 'Contact email', 120);
    perform cms_private.s_text(v, 'contact_phone', 'Contact phone', 40);
    perform cms_private.s_text(v, 'contact_address', 'Address', 200);
    if not (cms_private.safe_url(v ->> 'logo_url') and ((v ->> 'logo_url') ~ '^/' or (v ->> 'logo_url') ~* '^https://')) then
      raise exception 'The logo must be a path starting with / or an https:// address.' using errcode = '22023';
    end if;
    if coalesce(v ->> 'contact_email', '') <> '' and (v ->> 'contact_email') !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
      raise exception 'Enter a valid contact email address.' using errcode = '22023';
    end if;
    if coalesce(v ->> 'contact_phone', '') <> '' and (v ->> 'contact_phone') !~ '^[0-9+() .-]*$' then
      raise exception 'The phone number can only contain digits, spaces and + ( ) - .' using errcode = '22023';
    end if;
    if v -> 'socials' is not null and jsonb_typeof(v -> 'socials') <> 'null' then
      if jsonb_typeof(v -> 'socials') <> 'array' then raise exception 'Social links must be a list.' using errcode = '22023'; end if;
      if jsonb_array_length(v -> 'socials') > 8 then raise exception 'At most 8 social links.' using errcode = '22023'; end if;
      i := 0;
      for x in select e from jsonb_array_elements(v -> 'socials') e loop
        i := i + 1;
        if jsonb_typeof(x) <> 'object' or coalesce(x ->> 'platform', '') not in ('linkedin', 'x', 'facebook', 'instagram') then
          raise exception 'Social link % needs a platform.', i using errcode = '22023';
        end if;
        if (x ->> 'platform') = any (seen) then raise exception 'Each social platform can only be added once.' using errcode = '22023'; end if;
        seen := seen || (x ->> 'platform');
        if jsonb_typeof(x -> 'url') <> 'string' or char_length(x ->> 'url') > 300
           or (x ->> 'url') !~* '^https://' or not cms_private.safe_url(x ->> 'url') then
          raise exception 'Social link % must be an https:// address.', i using errcode = '22023';
        end if;
        perform cms_private.s_bool(x, 'drawer', 'Social link ' || i || ' menu setting');
      end loop;
    end if;

  elsif p_key = 'navigation' then
    perform cms_private.s_links(v -> 'links', 'Menu', 10);
    perform cms_private.s_text(v, 'drawer_cta_label', 'Menu button text', 60);
    if v -> 'cta' is not null and jsonb_typeof(v -> 'cta') <> 'null' then
      if jsonb_typeof(v -> 'cta') <> 'object' then raise exception 'The header button is not valid.' using errcode = '22023'; end if;
      perform cms_private.s_text(v -> 'cta', 'label', 'Header button text', 40, true);
      perform cms_private.s_url(v -> 'cta', 'href', 'Header button address', true);
      perform cms_private.s_bool(v -> 'cta', 'visible', 'Header button visibility');
    end if;

  elsif p_key = 'footer' then
    perform cms_private.s_text(v, 'blurb', 'Footer description', 300);
    perform cms_private.s_text(v, 'copyright', 'Copyright line', 150);
    perform cms_private.s_links(v -> 'legal_links', 'Legal', 6);
    if v -> 'columns' is not null and jsonb_typeof(v -> 'columns') <> 'null' then
      if jsonb_typeof(v -> 'columns') <> 'array' then raise exception 'Footer columns must be a list.' using errcode = '22023'; end if;
      if jsonb_array_length(v -> 'columns') > 3 then raise exception 'At most 3 footer columns.' using errcode = '22023'; end if;
      i := 0;
      for col in select e from jsonb_array_elements(v -> 'columns') e loop
        i := i + 1;
        if jsonb_typeof(col) <> 'object' then raise exception 'Footer column % is not valid.', i using errcode = '22023'; end if;
        perform cms_private.s_text(col, 'title', 'Footer column ' || i || ' title', 40, true);
        perform cms_private.s_links(col -> 'links', 'Footer column ' || i, 10);
      end loop;
    end if;

  elsif p_key = 'announcement' then
    perform cms_private.s_bool(v, 'enabled', 'Banner on/off');
    perform cms_private.s_text(v, 'text', 'Banner text', 200, (v -> 'enabled') = 'true'::jsonb);
    perform cms_private.s_text(v, 'link_label', 'Banner link text', 40);
    perform cms_private.s_url(v, 'link_url', 'Banner link address', false);
    perform cms_private.s_bool(v, 'dismissible', 'Dismissible');
    if v -> 'tone' is not null and jsonb_typeof(v -> 'tone') <> 'null' and (v ->> 'tone') not in ('info', 'success', 'warning') then
      raise exception 'Choose a banner style.' using errcode = '22023';
    end if;
    if coalesce(v ->> 'link_url', '') <> '' and btrim(coalesce(v ->> 'link_label', '')) = '' then
      raise exception 'Add link text for the banner link.' using errcode = '22023';
    end if;
    begin
      if coalesce(v ->> 'starts_at', '') <> '' then ts := (v ->> 'starts_at')::timestamptz; end if;
      if coalesce(v ->> 'ends_at', '') <> '' then te := (v ->> 'ends_at')::timestamptz; end if;
    exception when others then
      raise exception 'The banner dates are not valid.' using errcode = '22023';
    end;
    if ts is not null and te is not null and te <= ts then
      raise exception 'The banner must end after it starts.' using errcode = '22023';
    end if;
  end if;
end;
$$;

-- 2. Keep bad values out, and drafts private -------------------------------------------------------------------
-- SECURITY DEFINER: the trigger calls helpers in cms_private, which the signed-in role cannot reach directly.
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

drop trigger if exists cms_settings_validate on public.cms_settings;
create trigger cms_settings_validate before insert or update on public.cms_settings
  for each row execute function cms_private.validate_settings_row();

-- 3. Publish / discard (admin + MFA, audited) ------------------------------------------------------------------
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

-- Audit trail for media library actions (uploads and deletions), recorded as the signed-in admin.
create or replace function public.cms_log_media(p_action text, p_detail text default null)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  perform cms_private.assert_cms_admin();
  if p_action not in ('upload', 'delete', 'edit') then
    raise exception 'Invalid action' using errcode = '22023';
  end if;
  insert into public.activity_log (team_member_id, action_type, related_table, detail)
    values (auth.uid(), 'cms_' || p_action, 'cms_media', left(p_detail, 500));
end;
$$;

revoke all on function public.cms_publish_setting(text), public.cms_discard_setting_draft(text), public.cms_log_media(text, text) from public, anon;
grant execute on function public.cms_publish_setting(text), public.cms_discard_setting_draft(text), public.cms_log_media(text, text) to authenticated;

-- 4. Seed: exactly what the site shows today (generated from lib/cms/site-config.ts) -----------------------------
insert into public.cms_settings (key, value, is_public) values ('site', '{"name":"Diraflow","tagline":"Training data for frontier AI","logo_url":"/assets/logo.jpg","logo_alt":"Diraflow","contact_email":"","contact_phone":"","contact_address":"","socials":[{"platform":"linkedin","url":"https://www.linkedin.com/company/diraflow/","drawer":true},{"platform":"x","url":"https://x.com/diraflow_","drawer":true},{"platform":"facebook","url":"https://www.facebook.com/share/1HHQD7LH2U/","drawer":false},{"platform":"instagram","url":"https://www.instagram.com/diraflow_?utm_source=qr&igsh=MTVkdHRwem92dHQ4cQ==","drawer":true}]}'::jsonb, true)
  on conflict (key) do nothing;

insert into public.cms_settings (key, value, is_public) values ('navigation', '{"links":[{"label":"Home","href":"/","icon":"🏠"},{"label":"Solutions","href":"/solutions","icon":"⚙️"},{"label":"Industries","href":"/industries","icon":"🏭"},{"label":"Blog","href":"/blog","icon":"✍️"},{"label":"Careers","href":"/careers","icon":"💼"},{"label":"Contact Us","href":"/contact","icon":"✉️"},{"label":"Our Team","href":"/team","icon":"🏢"},{"label":"Report Concerns","href":"/report","icon":"🛡️"}],"cta":{"label":"Talk to us","href":"/contact"},"drawer_cta_label":"Talk to an expert →"}'::jsonb, true)
  on conflict (key) do nothing;

insert into public.cms_settings (key, value, is_public) values ('footer', '{"blurb":"Premium training data for AI agents and LLMs. Built by experts, trusted by frontier AI teams worldwide.","columns":[{"title":"Solutions","links":[{"label":"Environment Generation","href":"/solutions#environment"},{"label":"Agentic Datasets","href":"/solutions#agentic"},{"label":"Red-Teaming","href":"/solutions#redteaming"},{"label":"RLHF & Preference","href":"/solutions#rlhf"}]},{"title":"Company","links":[{"label":"Blog","href":"/blog"},{"label":"Careers","href":"/careers"},{"label":"FAQ","href":"/#faq"},{"label":"Industries","href":"/industries"},{"label":"Contact Us","href":"/contact"}]}],"legal_links":[{"label":"Code of Conduct","href":"/code-of-conduct"},{"label":"Privacy Policy","href":"/privacy-policy"}],"copyright":"© {year} Diraflow AI. All rights reserved."}'::jsonb, true)
  on conflict (key) do nothing;

insert into public.cms_settings (key, value, is_public) values ('announcement', '{"enabled":false,"text":"","link_label":"","link_url":"","tone":"info","dismissible":true,"starts_at":null,"ends_at":null}'::jsonb, true)
  on conflict (key) do nothing;

commit;
