import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { cookies, draftMode } from 'next/headers';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase';
import { isLive, pageSeoKey, type CmsPage, type CmsSeo } from './types';

export const PREVIEW_COOKIE = 'cms_preview';
/** Public pages are refreshed instantly on publish; this is the safety net (and how scheduled pages go live). */
export const PUBLIC_REVALIDATE_SECONDS = 300;

function build(tags: string[], token?: string): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      // Tag every request so publishing can invalidate exactly what changed (see lib/cms/revalidation.ts).
      fetch: (input, init) =>
        fetch(input, token
          ? ({ ...init, cache: 'no-store' } as RequestInit)
          : ({ ...init, next: { tags, revalidate: PUBLIC_REVALIDATE_SECONDS } } as RequestInit)),
    },
  });
}

/** Anonymous client (what visitors get). Used as a fallback when a preview token has expired. */
export const anonReader = (tags: string[]) => build(tags);

/**
 * The client public pages read content with. Visitors get the anonymous client, so the database only ever
 * returns live content. An administrator who started a preview gets a client carrying their own token,
 * which is what lets them see drafts: the same database rules, not a bypass.
 */
export async function getCmsReader(tags: string[]): Promise<{ sb: SupabaseClient; preview: boolean }> {
  const dm = await draftMode();
  if (dm.isEnabled) {
    const token = (await cookies()).get(PREVIEW_COOKIE)?.value;
    if (token) return { sb: build(tags, token), preview: true };
  }
  return { sb: build(tags), preview: false };
}

export type PageResult = { page: CmsPage; seo: CmsSeo | null; preview: boolean } | null;

export async function getPage(slug: string): Promise<PageResult> {
  const { sb, preview } = await getCmsReader(['cms:pages', `cms:page:${slug}`]);
  const { data: page, error } = await sb.from('cms_pages').select('*').eq('slug', slug).maybeSingle<CmsPage>();
  if (error || !page) return null;
  // Belt and braces: the database already hides drafts; never render one outside a preview either.
  if (!preview && !isLive(page.status, page.scheduled_at)) return null;
  const { data: seo } = await sb.from('cms_seo').select('*').eq('page_key', pageSeoKey(slug)).maybeSingle<CmsSeo>();
  return { page, seo: seo ?? null, preview };
}

/** Live pages, for the sitemap (wired in the SEO phase). */
export async function listLivePages(): Promise<Pick<CmsPage, 'slug' | 'updated_at'>[]> {
  const { sb } = await getCmsReader(['cms:pages']);
  const { data } = await sb.from('cms_pages').select('slug,updated_at,status,scheduled_at');
  return (data ?? [])
    .filter(p => isLive(p.status, p.scheduled_at))
    .map(p => ({ slug: p.slug as string, updated_at: p.updated_at as string }));
}
