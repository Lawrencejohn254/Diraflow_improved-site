import { getSupabase } from '@/lib/supabase';
import type { CmsContentTable, CmsRefreshTable, CmsStatus } from '@/lib/cms/types';

// Browser-side helpers shared by every CMS editor. The order matters and is the same everywhere:
//   1. change the database (the RPCs re-check admin + MFA and write the audit trail)
//   2. only if that succeeded, ask the server to refresh the public pages that show it

async function accessToken(): Promise<string> {
  const { data } = await getSupabase().auth.getSession();
  if (!data.session) throw new Error('Your session has expired. Sign in again.');
  return data.session.access_token;
}

/** Turns database errors into something an editor can act on. */
export function friendlyError(e: unknown): string {
  const msg = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  if (/cms_jobs_slug_key/i.test(msg)) return 'That web address is already used by another job. Choose a different one.';
  if (/cms_(solutions|industries)_slug_key/i.test(msg)) return 'That web address is already used. Choose a different one.';
  if (/cms_pages_slug_key|duplicate key/i.test(msg)) return 'That web address is already used by another page. Choose a different one.';
  if (/(cms_pages|cms_jobs|cms_solutions|cms_industries)_slug_check/i.test(msg)) return 'The web address can only use lowercase letters, numbers and single hyphens.';
  if (/cms_(pages|jobs)_title_check/i.test(msg)) return 'Enter a title (up to 200 characters).';
  if (/cms_jobs_display_order_check/i.test(msg)) return 'Display order must be a whole number from 0 to 9999.';
  if (/Not authorized|42501|row-level security/i.test(msg)) return 'You do not have permission to do that.';
  if (/MFA verification required/i.test(msg)) return 'Complete the authenticator check, then try again.';
  if (/JWT|session/i.test(msg)) return 'Your session has expired. Sign in again.';
  return msg;
}

/** Refresh the public pages for this content. Never throws: a failed refresh must not hide a successful save. */
export async function refreshPublicSite(table: CmsRefreshTable, slugs: (string | null | undefined)[]): Promise<boolean> {
  try {
    const res = await fetch('/api/cms/revalidate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await accessToken()}` },
      body: JSON.stringify({ table, slugs: [...new Set(slugs.filter((s): s is string => !!s))] }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function setStatus(table: CmsContentTable, id: string, status: CmsStatus, scheduledAt?: string | null) {
  const { data, error } = await getSupabase().rpc('cms_set_status', {
    p_table: table, p_id: id, p_status: status, p_scheduled_at: scheduledAt ?? null,
  });
  if (error) throw new Error(friendlyError(error));
  const refreshed = await refreshPublicSite(table, [(data as { slug?: string }).slug]);
  return { refreshed };
}

export async function deleteContent(table: CmsContentTable, id: string) {
  const { data, error } = await getSupabase().rpc('cms_delete_content', { p_table: table, p_id: id });
  if (error) throw new Error(friendlyError(error));
  const refreshed = await refreshPublicSite(table, [(data as { slug?: string }).slug]);
  return { refreshed };
}

export async function logActivity(action: string, table: CmsContentTable, id: string, detail?: string) {
  // Best effort: the audit entry must not block saving.
  await getSupabase().rpc('cms_log_activity', { p_action: action, p_table: table, p_id: id, p_detail: detail ?? null });
}

/** Starts a preview session on the server and returns the address to open. */
export async function startPreview(path: string): Promise<string> {
  const res = await fetch('/api/cms/preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await accessToken()}` },
    body: JSON.stringify({ path }),
  });
  const body = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !body.url) throw new Error(body.error || 'Could not start the preview.');
  return body.url;
}

/** Audit entry for media library actions (not tied to a content row). Best effort; recorded as the signed-in admin. */
export async function logActivityRaw(action: 'upload' | 'delete' | 'edit', _what: string, detail: string) {
  await getSupabase().rpc('cms_log_media', { p_action: action, p_detail: detail });
}
