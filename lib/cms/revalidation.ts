import { SLUG_RE, pagePath, type CmsRefreshTable } from './types';

export type RevalidationTargets = { paths: string[]; tags: string[]; /** invalidate everything under these layouts (e.g. '/' = the whole site) */ layouts?: string[] };

/**
 * What to refresh on the public site when a piece of content changes.
 * Add one case per content module as it is built (jobs → /careers, articles → /blog, ...).
 * Returns null for unknown input so the API route can refuse it.
 */
export function revalidationTargets(table: string, slug?: string | null): RevalidationTargets | null {
  const cleanSlug = slug && SLUG_RE.test(slug) && slug.length <= 80 ? slug : null;
  switch (table as CmsRefreshTable) {
    case 'cms_pages':
      return {
        paths: [...(cleanSlug ? [pagePath(cleanSlug)] : []), '/sitemap.xml'],
        tags: ['cms:pages', ...(cleanSlug ? [`cms:page:${cleanSlug}`] : [])],
      };
    case 'cms_solutions':
      return { paths: ['/solutions', ...(cleanSlug ? [`/${cleanSlug}`] : [])], tags: ['cms:solutions'] };
    case 'cms_industries':
      return { paths: ['/industries', '/industry-detail'], tags: ['cms:industries'] };
    case 'cms_homepage':
      return { paths: ['/'], tags: ['cms:homepage'] };
    case 'cms_settings':
      return { paths: [], tags: ['cms:settings'], layouts: ['/'] };
    case 'cms_jobs':
      return { paths: ['/careers'], tags: ['cms:jobs'] };
    default:
      return null;
  }
}
