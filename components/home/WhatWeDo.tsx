/* eslint-disable @next/next/no-img-element */
import type { WhatWeDoContent } from '@/lib/cms/homepage-spec';
import { TitleText } from './parts';

export default function WhatWeDo({ c }: { c: WhatWeDoContent }) {
  return (
    <section className="video-showcase-section">
      <div className="video-showcase-header">
        {c.label && <div className="section-label" style={{ justifyContent: 'center', marginBottom: '.75rem' }}>{c.label}</div>}
        <h2 className="section-title" style={{ textAlign: 'center', marginBottom: '.75rem' }}><TitleText t={c.title} /></h2>
        {c.description && <p style={{ textAlign: 'center', color: 'var(--muted)', maxWidth: '42rem', margin: '0 auto 2.5rem', fontSize: '1rem', lineHeight: '1.75' }}>{c.description}</p>}
      </div>
      <div className="video-mosaic" style={{ display: 'grid', gridTemplateColumns: `repeat(${c.tiles.length}, 1fr)`, gridTemplateRows: '420px', gap: '0.75rem', width: '100%' }}>
        {c.tiles.map((t, i) => (
          <div className="vm-cell" key={i} style={{ position: 'relative', borderRadius: '1rem', overflow: 'hidden' }}>
            <img src={t.image} alt={t.alt} loading="lazy" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transition: 'transform 0.5s ease' }} className="hover-zoom" />
            <div style={{ position: 'absolute', inset: '0', background: 'linear-gradient(to top, rgba(0,0,0,0.72) 0%, rgba(0,0,0,0.08) 60%)' }}></div>
            <div style={{ position: 'absolute', bottom: '1.25rem', left: '1.25rem', background: 'rgba(10,10,10,0.75)', border: '1px solid rgba(255,255,255,0.12)', backdropFilter: 'blur(8px)', borderRadius: '2rem', padding: '0.45rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.7rem', fontWeight: '700', letterSpacing: '0.08em', color: '#fff', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#c8922a', display: 'inline-block', flexShrink: '0' }}></span>
              {t.caption}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
