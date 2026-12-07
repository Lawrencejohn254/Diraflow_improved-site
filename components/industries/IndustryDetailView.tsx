/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { CSSProperties } from 'react';
import type { IndustriesPageDoc, IndustryDetail } from '@/lib/cms/catalog-spec';

/** One industry's detail page. The accent colors are validated (#hex or rgba only) before they reach a style. */
export default function IndustryDetailView({ s, texts }: { s: IndustryDetail; texts: IndustriesPageDoc['detail'] }) {
  return (
    <div className="pg-ind">
      <div className="page">
        <Link href="/industries" className="back-link">{texts.back_label}</Link>
        <div className="hero-panel" id="hero-panel" style={{ '--accent': s.accent, '--accent-soft': s.accent_soft } as CSSProperties}>
          <div className="ind-hero-grid">
            <div>
              {texts.eyebrow && <div className="ind-eyebrow">{texts.eyebrow}</div>}
              <h1 id="detail-title">{s.title}</h1>
              <p id="detail-intro" className="intro">{s.intro}</p>
              <ul className="bullet-list" id="detail-bullets">{s.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>
              <div className="chip-row" id="detail-chips">{s.chips.map((c, i) => <span className="chip" key={i}>{c}</span>)}</div>
            </div>
            <div className="hero-media"><img id="hero-image" src={s.image} alt={`${s.title} illustration`} /></div>
          </div>
          {s.pillars.length > 0 && (
            <div className="detail-section">
              <h2>{texts.pillars_heading}</h2>
              <div className="detail-grid" id="detail-pillars">
                {s.pillars.map((p, i) => <div className="pillar" key={i}><h3>{p.heading}</h3><p>{p.text}</p></div>)}
              </div>
            </div>
          )}
          <div className="insight-card">
            <div className="insight-box"><h3 id="impact-title">{s.impact_title}</h3><p id="impact-text">{s.impact_text}</p></div>
            <div className="quote-box">
              <h3>{texts.why_title}</h3>
              <p>{texts.why_text}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
