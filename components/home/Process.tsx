/* eslint-disable @next/next/no-img-element */
import type { ProcessContent } from '@/lib/cms/homepage-spec';
import { TitleText, altStyle, pad2 } from './parts';

export default function Process({ c, alt }: { c: ProcessContent; alt: boolean }) {
  return (
    <section className="block" style={altStyle(alt)}><div className="container">
      {c.label && <div className="section-label">{c.label}</div>}
      <h2 className="section-title" style={{ marginBottom: '3rem' }}><TitleText t={c.title} /></h2>
      <div className="grid-2">
        <div><div className="process-list">
          {c.steps.map((s, i) => (
            <div className="process-step" key={i}>
              <div className="step-num">{pad2(i + 1)}</div>
              <div><h3>{s.title}</h3>{s.body && <p>{s.body}</p>}</div>
            </div>
          ))}
        </div></div>
        {c.image && <div style={{ display: 'flex', alignItems: 'center' }}><div className="feature-img" style={{ width: '100%', aspectRatio: '3/4' }}><img src={c.image} alt={c.image_alt} loading="lazy" /></div></div>}
      </div>
    </div></section>
  );
}
