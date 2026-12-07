import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import SolutionPage from '@/components/solutions/SolutionPage';
import { getSolutionPage, listSolutionSlugs } from '@/lib/cms/catalog';
import { SLUG_RE } from '@/lib/cms/types';

// Solution pages (3D, audio, video, NLP and any created in Admin → Website → Solutions) are rendered from the CMS.
// Pages that exist at build time are pre-built; a solution published later renders on demand and is then cached.
export const revalidate = 300;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await listSolutionSlugs()).map(service => ({ service }));
}

export async function generateMetadata({ params }: { params: Promise<{ service: string }> }): Promise<Metadata> {
  const slug = (await params).service;
  if (!SLUG_RE.test(slug)) return {};
  const res = await getSolutionPage(slug);
  if (!res) return {};
  const m = res.page.meta;
  return {
    title: m.title,
    description: m.description || undefined,
    openGraph: { title: m.og_title || undefined, description: m.og_description || undefined, type: 'website' },
    robots: res.preview ? { index: false, follow: false } : undefined,
  };
}

export default async function Page({ params }: { params: Promise<{ service: string }> }) {
  const slug = (await params).service;
  if (!SLUG_RE.test(slug)) notFound();
  const res = await getSolutionPage(slug);
  if (!res) notFound();
  return <SolutionPage page={res.page} />;
}
