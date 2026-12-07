import type { Metadata } from 'next';
import { CSS } from './legacy';
import IndustriesIndex from '@/components/industries/IndustriesIndex';
import { getIndustriesIndex } from '@/lib/cms/catalog';

export const metadata: Metadata = {
  "title": "Industries — Diraflow",
  "description": "Diraflow builds specialised AI training data for every industry — from healthcare and legal to finance, cybersecurity, and multilingual AI.",
  "openGraph": {
    "title": "Industries — Diraflow",
    "description": "Domain-specific AI training data for every vertical — built by experts who actually work in your field.",
    "type": "website"
  }
};

// Cards and text come from Admin → Website → Industries. Publishing refreshes this page immediately; this is the safety net.
export const revalidate = 300;

export default async function Page() {
  const { doc, cards } = await getIndustriesIndex();
  return (
    <>
      {CSS && <style dangerouslySetInnerHTML={{ __html: CSS }} />}
      <IndustriesIndex doc={doc} cards={cards} />
    </>
  );
}
