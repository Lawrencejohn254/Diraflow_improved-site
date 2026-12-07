import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase';

export type CmsAuth = { ok: true; token: string } | { ok: false; status: 401 | 403; error: string };

/**
 * Server-side gate for CMS API routes. The admin signs in with Supabase in the browser, so the
 * caller proves who they are with their access token (Authorization: Bearer ...). We never trust the
 * token ourselves: Supabase Auth verifies it, and the database's own is_admin() / mfa_satisfied()
 * rules decide. No service-role key is involved.
 */
export async function requireCmsAdmin(req: Request): Promise<CmsAuth> {
  const m = /^Bearer\s+(\S+)$/i.exec(req.headers.get('authorization') ?? '');
  if (!m) return { ok: false, status: 401, error: 'Sign in to continue.' };
  const token = m[1];

  const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });

  const { data, error } = await sb.auth.getUser(token);
  if (error || !data.user) return { ok: false, status: 401, error: 'Your session has expired. Sign in again.' };

  const [admin, mfa] = await Promise.all([sb.rpc('is_admin'), sb.rpc('mfa_satisfied')]);
  if (admin.error || admin.data !== true) return { ok: false, status: 403, error: 'Only administrators can do this.' };
  if (mfa.error || mfa.data !== true) return { ok: false, status: 403, error: 'Complete the authenticator check first.' };

  return { ok: true, token };
}

export { safeInternalPath } from './auth.pure';
