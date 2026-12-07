import type { HomeSection } from '@/lib/cms/homepage';
import CaseStudies from './CaseStudies';
import Contact from './Contact';
import Faq from './Faq';
import Hero from './Hero';
import Philosophy from './Philosophy';
import Process from './Process';
import Stats from './Stats';
import VisionMission from './VisionMission';
import WhatWeDo from './WhatWeDo';

/** Sections that use the plain / tinted "block" look. They alternate in the order they appear, so reordering keeps the rhythm. */
const BLOCK = new Set(['case_studies', 'process', 'stats', 'philosophy', 'faq', 'contact']);

export default function HomeSections({ sections }: { sections: HomeSection[] }) {
  let blocks = 0;
  return (
    <>
      {sections.map(s => {
        const alt = BLOCK.has(s.key) ? blocks++ % 2 === 0 : false;
        switch (s.key) {
          case 'hero': return <Hero key={s.key} c={s.content} />;
          case 'what_we_do': return <WhatWeDo key={s.key} c={s.content} />;
          case 'case_studies': return <CaseStudies key={s.key} c={s.content} alt={alt} />;
          case 'process': return <Process key={s.key} c={s.content} alt={alt} />;
          case 'stats': return <Stats key={s.key} c={s.content} alt={alt} />;
          case 'philosophy': return <Philosophy key={s.key} c={s.content} alt={alt} />;
          case 'faq': return <Faq key={s.key} c={s.content} alt={alt} />;
          case 'contact': return <Contact key={s.key} c={s.content} alt={alt} />;
          case 'vision_mission': return <VisionMission key={s.key} c={s.content} />;
        }
      })}
    </>
  );
}
