import type { Metadata } from 'next';
import './page.css';
import SolutionsIndex from '@/components/solutions/SolutionsIndex';
import { getSolutionsIndex } from '@/lib/cms/catalog';

export const metadata: Metadata = {
  "title": "Solutions — Diraflow",
  "description": "Diraflow's full suite of AI training data solutions — from agentic environments and red-teaming to STEM data and RLHF preference datasets.",
  "openGraph": {
    "title": "Solutions — Diraflow",
    "type": "website"
  }
};

// Cards and text come from Admin → Website → Solutions. Publishing refreshes this page immediately; this is the safety net.
export const revalidate = 300;

export default async function Page() {
  const { doc, cards } = await getSolutionsIndex();
  return <SolutionsIndex doc={doc} cards={cards} />;
}
