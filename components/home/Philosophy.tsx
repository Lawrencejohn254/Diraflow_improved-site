/* eslint-disable @next/next/no-img-element */
import type { PhilosophyContent } from '@/lib/cms/homepage-spec';
import { TitleText, altStyle } from './parts';

export default function Philosophy({ c, alt }: { c: PhilosophyContent; alt: boolean }) {
  return (
    <section className="block" style={altStyle(alt)}><div className="container"><div className="feature-row">
      {c.image && <div className="feature-img" style={{ aspectRatio: '1/1' }}><img src={c.image} alt={c.image_alt} loading="lazy" /></div>}
      <div className="feature-text">
        {c.label && <div className="section-label">{c.label}</div>}
        <h2><TitleText t={c.title} /></h2>
        {c.body && <p>{c.body}</p>}
        {c.bullets.length > 0 && <ul className="feature-list">{c.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}></div>
      </div>
    </div></div></section>
  );
}
