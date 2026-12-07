import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase';
import { getCmsReader, PUBLIC_REVALIDATE_SECONDS } from './public';
import type { CmsJob } from './job-types';
import { isLive } from './types';

/**
 * Job openings for the public careers page, newest content first by display order.
 * Visitors get live jobs only (the database enforces it). An administrator in preview mode also gets drafts,
 * so they can see a job before it goes out.
 *
 * Throws if the database cannot be read: an error must never be cached as "no openings". With Next.js's
 * revalidation, a failed refresh keeps serving the last good page.
 */
export async function getPublishedJobs(): Promise<{ jobs: CmsJob[]; preview: boolean }> {
  const reader = await getCmsReader(['cms:jobs']);
  let { sb } = reader;
  let preview = reader.preview;

  let res = await sb.from('cms_jobs').select('*').order('display_order').order('created_at');
  if (res.error && preview) {
    // The preview token can expire mid-session; fall back to what visitors see rather than failing the page.
    sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: (input, init) => fetch(input, { ...init, next: { tags: ['cms:jobs'], revalidate: PUBLIC_REVALIDATE_SECONDS } } as RequestInit) },
    });
    preview = false;
    res = await sb.from('cms_jobs').select('*').order('display_order').order('created_at');
  }
  if (res.error) throw new Error('Could not load job openings: ' + res.error.message);

  const rows = (res.data ?? []) as CmsJob[];
  const jobs = preview ? rows.filter(j => j.status !== 'archived') : rows.filter(j => isLive(j.status, j.scheduled_at));
  return { jobs, preview };
}
