import type { Metadata } from 'next';
import { CSS } from './legacy';
import HomeSections from '@/components/home/HomeSections';
import { getHomepage } from '@/lib/cms/homepage';

export const metadata: Metadata = {
  "title": "Diraflow — Home",
  "description": "Diraflow builds world-class training data for AI agents and LLMs — from agentic environments to red-teaming datasets. Trusted by leading AI teams.",
  "openGraph": {
    "title": "Diraflow — Premium Training Data for AI",
    "description": "Expert-curated training data for AI agents, LLMs, and safety research.",
    "type": "website"
  }
};

// The sections below come from Admin → Website → Homepage (with built-in fallbacks). Publishing refreshes this page
// immediately; this is the safety net, and how nothing stays stale for long.
export const revalidate = 300;

export default async function Page() {
  const { sections, preview } = await getHomepage();
  return (
    <>
      {CSS && <style dangerouslySetInnerHTML={{ __html: CSS }} />}
      {preview && <p role="status" style={{ margin: 0, padding: '.5rem 1rem', textAlign: 'center', fontSize: '.85rem', background: '#fff4d6', color: '#5c4400' }}>Preview mode: you are seeing unpublished homepage drafts that visitors cannot see.</p>}
      <HomeSections sections={sections} />
    </>
  );
}
