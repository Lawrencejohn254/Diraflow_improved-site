/* eslint-disable @next/next/no-img-element */
import type { CaseStudiesContent } from '@/lib/cms/homepage-spec';
import { TitleText, altStyle } from './parts';

export default function CaseStudies({ c, alt }: { c: CaseStudiesContent; alt: boolean }) {
  return (
    <section className="block" style={altStyle(alt)}><div className="container">
      {c.label && <div className="section-label">{c.label}</div>}
      <h2 className="section-title" style={{ marginBottom: '3rem' }}><TitleText t={c.title} /></h2>
      <div className="case-studies-grid">
        {c.items.map((it, i) => i === 0 ? (
          // The first case study is the large featured card (with the image); the others are the small cards.
          <div className="cs-card cs-card-featured" key={i}>
            {it.image && <div className="cs-card-img"><img src={it.image} alt={it.image_alt} loading="lazy" /></div>}
            <div className="cs-card-body cs-card-body-dark">
              {it.eyebrow && <div className="cs-eyebrow">{it.eyebrow}</div>}
              <h3>{it.title}</h3>
              {it.body && <p>{it.body}</p>}
              {it.stats.length > 0 && <div className="cs-stats">{it.stats.map((s, j) => <div key={j}><div className="cs-stat-num">{s.value}</div><div className="cs-stat-lbl">{s.label}</div></div>)}</div>}
            </div>
          </div>
        ) : (
          <div className="cs-card cs-card-small" key={i}>
            <div className="cs-card-body">
              {it.eyebrow && <div className="cs-eyebrow cs-eyebrow-subtle">{it.eyebrow}</div>}
              <h3>{it.title}</h3>
              {it.body && <p>{it.body}</p>}
              {it.stats.length > 0 && <div className="cs-stats cs-stats-light">{it.stats.map((s, j) => <div key={j}><div className="cs-stat-num cs-stat-dark">{s.value}</div><div className="cs-stat-lbl">{s.label}</div></div>)}</div>}
            </div>
          </div>
        ))}
      </div>
    </div></section>
  );
}
