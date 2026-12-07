/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import Rich from '@/components/Rich';
import type { CompareSide, SolutionPageContent } from '@/lib/cms/catalog-spec';
import SolutionBriefForm from './SolutionBriefForm';
import '../service-page.css';

function Compare({ side, kind }: { side: CompareSide; kind: 'bad' | 'good' }) {
  const mark = kind === 'bad' ? '✗' : '✓';
  const color = kind === 'bad' ? 'var(--red)' : 'var(--green)';
  return (
    <div className="sv-compare-card">
      <div className={`sv-compare-header sv-${kind}`}>
        <div className="sv-label">{side.label}</div>
        <h3>{side.heading}</h3>
      </div>
      <div className="sv-compare-body">
        <ul className="sv-compare-list">
          {side.items.map((i, n) => <li key={n}><span className="sv-icon" style={{ color }}>{mark}</span>{i}</li>)}
        </ul>
      </div>
    </div>
  );
}

/** A template solution page (3D / audio / video / NLP and any new ones). Same markup the data-driven pages always had. */
export default function SolutionPage({ page }: { page: SolutionPageContent }) {
  const { head, types, quality, cta } = page;
  return (
    <div className="pg-sv">
      <section className="sv-page-head">
        <div className="sv-container-wide">
          <div className="sv-section-label sv-fade-up sv-fade-up-1">{head.label}</div>
          <h1 className="sv-fade-up sv-fade-up-2"><Rich text={head.title} /></h1>
          <p className="sv-fade-up sv-fade-up-3">{head.intro}</p>
        </div>
      </section>

      <div style={{ padding: '1.5rem 0', textAlign: 'center', background: 'var(--bg)' }}>
        <div className="sv-container-wide"><Link href="/solutions" className="sv-btn sv-btn-outline">{page.back_label}</Link></div>
      </div>

      <section className="services-section">
        <div className="sv-container-wide">
          <div className="services-section-head">
            <div className="sv-section-label" style={{ justifyContent: 'center' }}>{types.label}</div>
            <h2><Rich text={types.heading} /></h2>
            <p>{types.intro}</p>
          </div>
          <div className="type-list">
            {types.items.map((item, i) => (
              <div key={i} className={`type-row${item.reverse ? ' reverse' : ''}`}>
                <div className="type-media"><img src={item.image} alt={item.image_alt} loading="lazy" /></div>
                <div className="type-body">
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                  {item.use_cases && <p className="use-cases"><Rich text={item.use_cases} /></p>}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="quality-section">
        <div className="sv-container-wide">
          <div className="sv-section-label">{quality.label}</div>
          <h2 className="sv-section-title"><Rich text={quality.heading} /></h2>
          <p className="sv-section-intro">{quality.intro}</p>
          <div className="sv-compare-grid">
            <Compare side={quality.bad} kind="bad" />
            <Compare side={quality.good} kind="good" />
          </div>
        </div>
      </section>

      <section className="cta-form-section" id="get-a-quote">
        <div className="sv-container-wide">
          <div className="cta-form-grid">
            <div>
              <div className="sv-section-label">{cta.label}</div>
              <h2 className="sv-section-title"><Rich text={cta.heading} /></h2>
              <p style={{ fontSize: '0.9rem', color: 'var(--fg2)', lineHeight: 1.8 }}>{cta.text}</p>
              <div className="cta-bullets">
                {cta.bullets.map((b, i) => (
                  <div className="cta-bullet" key={i}>
                    <span>{b.icon}</span>
                    {b.href ? <a href={b.href} style={{ color: 'var(--fg2)' }}>{b.text}</a> : <span>{b.text}</span>}
                  </div>
                ))}
              </div>
            </div>
            <div className="form-card">
              <h3>{cta.form_title}</h3>
              <p>{cta.form_intro}</p>
              <SolutionBriefForm cta={cta} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
