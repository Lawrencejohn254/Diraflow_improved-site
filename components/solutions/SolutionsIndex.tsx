/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { FormspreeForm, FormSubmit, FormMessage } from '@/components/forms';
import Rich from '@/components/Rich';
import { BRIEF_ENDPOINT } from '@/lib/formspree';
import type { CompareSide, SolutionsPageDoc } from '@/lib/cms/catalog-spec';
import type { SolutionCardView } from '@/lib/cms/catalog';

function Compare({ side, kind }: { side: CompareSide; kind: 'bad' | 'good' }) {
  return (
    <div className="sol-compare-card">
      <div className={`sol-compare-header sol-${kind}`}><div className="sol-label">{side.label}</div><h3>{side.heading}</h3></div>
      <div className="sol-compare-body"><ul className="sol-compare-list">
        {side.items.map((t, i) => <li key={i}><span className="sol-icon" style={{ color: kind === 'bad' ? 'var(--red)' : 'var(--green)' }}>{kind === 'bad' ? '✗' : '✓'}</span>{t}</li>)}
      </ul></div>
    </div>
  );
}

/** The /solutions page: intro, one card per solution, the comparison and the enquiry section. */
export default function SolutionsIndex({ doc, cards }: { doc: SolutionsPageDoc; cards: SolutionCardView[] }) {
  const { head, list, quality, cta } = doc;
  return (
    <div className="pg-sol">
      <section className="sol-page-head"><div className="sol-container-wide">
        <div className="sol-section-label sol-fade-up sol-fade-up-1">{head.label}</div>
        <h1 className="sol-fade-up sol-fade-up-2"><Rich text={head.title} /></h1>
        <p className="sol-fade-up sol-fade-up-3">{head.intro}</p>
      </div></section>

      <section className="services-section"><div className="sol-container-wide">
        <div className="services-section-head">
          <div className="sol-section-label" style={{ justifyContent: 'center' }}>{list.label}</div>
          <h2><Rich text={list.heading} /></h2>
          <p>{list.intro}</p>
        </div>
        <div className="cards-grid">
          {cards.map(({ slug, card }) => (
            <article className="svc-card" key={slug}>
              <div className="svc-card-img"><img src={card.image} alt={card.image_alt} loading="lazy" />{card.badge && <>{' '}<span className="svc-badge">{card.badge}</span></>}</div>
              <div className="svc-card-body">
                {card.icon && <div className="svc-icon">{card.icon}</div>}
                <h3>{card.title}</h3>
                <p>{card.summary}</p>
                <Link href={`/${slug}`} className="svc-btn">{list.card_link_label} <span className="arrow">→</span></Link>
              </div>
            </article>
          ))}
        </div>
      </div></section>

      <section className="quality-section"><div className="sol-container-wide">
        <div className="sol-section-label">{quality.label}</div>
        <h2 className="sol-section-title"><Rich text={quality.heading} /></h2>
        <p className="sol-section-intro">{quality.intro}</p>
        <div className="sol-compare-grid"><Compare side={quality.bad} kind="bad" /><Compare side={quality.good} kind="good" /></div>
      </div></section>

      <section className="cta-form-section" id="get-a-quote"><div className="sol-container-wide"><div className="cta-form-grid">
        <div>
          <div className="sol-section-label">{cta.label}</div>
          <h2 className="sol-section-title"><Rich text={cta.heading} /></h2>
          <p style={{ fontSize: '0.9rem', color: 'var(--fg2)', lineHeight: '1.8' }}>{cta.text}</p>
          <div className="cta-bullets">
            {cta.bullets.map((b, i) => (
              <div className="cta-bullet" key={i}><span>{b.icon}</span>{b.href ? <a href={b.href} style={{ color: 'var(--fg2)' }}>{b.text}</a> : <span>{b.text}</span>}</div>
            ))}
          </div>
        </div>
        <div className="form-card">
          <h3>{cta.form_title}</h3>
          <p>{cta.form_intro}</p>
          <FormspreeForm id="brief" action={BRIEF_ENDPOINT} resetAfterMs={4000} className="form-fields">
            <input type="hidden" name="_subject" value={cta.form_subject} />
            <div><label className="form-label">Name *</label>{' '}<input type="text" name="name" required placeholder="Your full name" className="brief-field" /></div>
            <div><label className="form-label">Work email *</label>{' '}<input type="email" name="email" required placeholder="you@company.com" className="brief-field" /></div>
            <div><label className="form-label">{cta.select_label}</label>{' '}
              <select name="solution" required className="brief-field" defaultValue=""><option value="" disabled>{cta.select_placeholder}</option>{cta.options.map((o, i) => <option key={i}>{o}</option>)}</select>
            </div>
            <div><label className="form-label">Project brief *</label><textarea name="brief" required rows={4} placeholder={cta.brief_placeholder} className="brief-field" /></div>
            <FormSubmit id="brief-submit-btn" className="sol-btn" style={{ width: '100%', justifyContent: 'center' }} idle={cta.submit_label} busy="Sending…" retry={cta.submit_label} hideOnSuccess />
            <FormMessage kind="success" as="p" id="brief-success" style={{ display: 'none', fontSize: '.85rem', color: '#7ecb8f', textAlign: 'center', margin: '0' }}>{cta.success_message}</FormMessage>
            <FormMessage kind="error" as="p" id="brief-error" style={{ display: 'none', fontSize: '.85rem', color: '#e07070', textAlign: 'center', margin: '0' }}>{cta.error_message}</FormMessage>
            {cta.footnote && <p style={{ fontSize: '.72rem', color: 'var(--subtle)', textAlign: 'center', margin: '0' }}>{cta.footnote}</p>}
          </FormspreeForm>
        </div>
      </div></div></section>
    </div>
  );
}
