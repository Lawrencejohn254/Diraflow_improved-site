// Shared CMS vocabulary. Safe to import from both server and client code.

/** The publishing lifecycle every managed content item moves through. */
export const CMS_STATUSES = ['draft', 'scheduled', 'published', 'unpublished', 'archived'] as const;
export type CmsStatus = (typeof CMS_STATUSES)[number];

export const CMS_STATUS_LABEL: Record<CmsStatus, string> = {
  draft: 'Draft',
  scheduled: 'Scheduled',
  published: 'Published',
  unpublished: 'Unpublished',
  archived: 'Archived',
};

/** Tables the generic cms_set_status / cms_delete_content RPCs accept. Keep in step with cms_private.resolve_content_table(). */
export type CmsContentTable = 'cms_pages' | 'cms_jobs' | 'cms_solutions' | 'cms_industries';
/** Settings use their own publish functions, but share the refresh endpoint. */
export type CmsRefreshTable = CmsContentTable | 'cms_settings' | 'cms_homepage';

export type CmsPage = {
  id: string;
  slug: string;
  title: string;
  content: { body?: string } & Record<string, unknown>;
  status: CmsStatus;
  published_at: string | null;
  scheduled_at: string | null;
  archived_at: string | null;
  featured_image: string | null;
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
};

export type CmsSeo = {
  page_key: string;
  title: string | null;
  description: string | null;
  og_image: string | null;
  canonical_url: string | null;
  noindex: boolean;
};

/**
 * True when visitors can see the item: published, or scheduled with its time reached.
 * Mirrors the public read policy in the database (which is what actually enforces it).
 */
export function isLive(status: CmsStatus, scheduledAt: string | null, now: number = Date.now()): boolean {
  if (status === 'published') return true;
  if (status === 'scheduled' && scheduledAt) return new Date(scheduledAt).getTime() <= now;
  return false;
}

export const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "About Diraflow & Team!" → "about-diraflow-team" (max 80 chars, matches the database check). */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Public address of a CMS page. */
export const pagePath = (slug: string) => `/p/${slug}`;
/** Key used for the page's row in cms_seo. */
export const pageSeoKey = (slug: string) => `p/${slug}`;
