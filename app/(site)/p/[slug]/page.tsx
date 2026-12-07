import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getPage } from '@/lib/cms/public';
import { SLUG_RE, pagePath } from '@/lib/cms/types';

// Renders pages created in Admin → Website pages. Only live pages are served (the database enforces it);
// an administrator who clicked Preview also sees drafts, with a banner.
// This is the Phase 2 test route. Phase 8 decides which existing pages (About, Privacy, ...) move onto the CMS.
// Next.js only accepts a literal number here (keep it equal to PUBLIC_REVALIDATE_SECONDS in lib/cms/public.ts).
export const revalidate = 300;

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) return {};
  const res = await getPage(slug);
  if (!res) return { robots: { index: false, follow: false } };
  const { page, seo, preview } = res;
  return {
    title: seo?.title || page.title,
    description: seo?.description || undefined,
    alternates: { canonical: seo?.canonical_url || pagePath(slug) },
    openGraph: seo?.og_image ? { images: [seo.og_image] } : undefined,
    robots: preview || seo?.noindex ? { index: false, follow: false } : undefined,
  };
}

export default async function CmsPage({ params }: Props) {
  const { slug } = await params;
  if (!SLUG_RE.test(slug)) notFound();
  const res = await getPage(slug);
  if (!res) notFound();
  const { page, preview } = res;

  // Plain text for now: blank line = new paragraph. React escapes everything, so content can never inject markup.
  // Rich text arrives with the blog editor in a later phase.
  const paragraphs = String(page.content.body ?? '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);

  return (
    <>
      {preview && (
        <div role="status" style={{ background: '#fff4d6', color: '#5c4400', padding: '.65rem 1rem', textAlign: 'center', fontSize: '.9rem' }}>
          Preview: this is {page.status === 'published' ? 'the live page' : `a ${page.status} page`} and visitors cannot see it unless it is live.{' '}
          <a href={`/api/cms/preview?redirect=${encodeURIComponent(pagePath(slug))}`}>Exit preview</a>
        </div>
      )}
      <section className="block">
        <div className="container" style={{ maxWidth: 760 }}>
          <h1 className="section-title">{page.title}</h1>
          {paragraphs.map((p, i) => <p key={i} style={{ lineHeight: 1.7 }}>{p}</p>)}
        </div>
      </section>
    </>
  );
}
