-- Rolls back 20261201150000_cms_site_settings.sql.
-- WARNING: deletes the site / navigation / footer / announcement rows (live and drafts) from cms_settings.
-- The site keeps working: the code falls back to its built-in defaults when these rows are missing.
begin;
drop function if exists public.cms_log_media(text, text);
drop function if exists public.cms_discard_setting_draft(text);
drop function if exists public.cms_publish_setting(text);
drop trigger if exists cms_settings_validate on public.cms_settings;
drop function if exists cms_private.validate_settings_row();
delete from public.cms_settings where key in ('site','navigation','footer','announcement','site_draft','navigation_draft','footer_draft','announcement_draft');
delete from public.cms_revisions where content_type = 'cms_settings';
drop function if exists cms_private.validate_setting(text, jsonb);
drop function if exists cms_private.s_links(jsonb, text, int);
drop function if exists cms_private.s_url(jsonb, text, text, boolean);
drop function if exists cms_private.s_bool(jsonb, text, text);
drop function if exists cms_private.s_text(jsonb, text, text, int, boolean);
drop function if exists cms_private.safe_url(text);
commit;
