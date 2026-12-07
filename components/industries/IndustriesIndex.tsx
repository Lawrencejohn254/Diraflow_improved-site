/* eslint-disable @next/next/no-img-element */
import { Fragment } from 'react';
import { FormspreeForm, FormSubmit, FormMessage } from '@/components/forms';
import IndustryToggle from '@/components/IndustryToggle';
import LinkButton from '@/components/LinkButton';
import Rich from '@/components/Rich';
import { pad2 } from '@/components/home/parts';
import { BRIEF_ENDPOINT } from '@/lib/formspree';
import type { CompareSide, IndustriesPageDoc } from '@/lib/cms/catalog-spec';
import type { IndustryCardView } from '@/lib/cms/catalog';

function Compare({ side, kind }: { side: CompareSide; kind: 'bad' | 'good' }) {
  return (
    <div className="compare-card">
      <div className={`compare-header ${kind}`}><div className="label">{side.label}</div><h3>{side.heading}</h3></div>
      <div className="compare-body"><ul className="compare-list">
        {side.items.map((t, i) => <li key={i}><span className="icon" style={{ color: kind === 'bad' ? 'var(--red)' : 'var(--green)' }}>{kind === 'bad' ? '✗' : '✓'}</span>{' '}{t}</li>)}
      </ul></div>
    </div>
  );
}

function Card({ view, doc }: { view: IndustryCardView; doc: IndustriesPageDoc }) {
  const { slug, card } = view;
  const href = card.link || `/industry-detail?industry=${encodeURIComponent(slug)}`;
  return (
    <div className={'industry-card' + (card.dark ? ' industry-card-dark' : '')} id={slug}>
      <div className="industry-card-media"><img src={card.image} alt={card.image_alt} loading="lazy" /></div>
      <div className="industry-card-body">
        {card.tags.length > 0 && <div className="industry-tags">{card.tags.map((t, i) => <Fragment key={i}>{i > 0 && ' '}<span className="industry-tag">{t}</span></Fragment>)}</div>}
        {card.icon && <div className="industry-icon">{card.icon}</div>}
        <h3>{card.title}</h3>
        <p className="industry-summary" style={card.dark ? { color: 'rgba(255,255,255,0.6)' } : undefined}>{card.summary}</p>
        {card.features.length > 0 && <ul className="industry-features industry-hidden">{card.features.map((f, i) => <li key={i}>{f}</li>)}</ul>}
        <IndustryToggle href={href} label={doc.cards.more_label} />
        <LinkButton href="/contact" className="industry-cta">{card.cta_label || doc.cards.quote_label}</LinkButton>
        {card.show_email && doc.cards.email && (
          <p style={{ marginTop: '0.875rem', fontSize: '0.78rem', color: 'rgba(255,255,255,0.4)' }}>
            {doc.cards.email_prefix}{' '}<a href={`mailto:${doc.cards.email}`} style={{ color: 'rgba(255,255,255,0.65)', textDecoration: 'underline', textUnderlineOffset: '3px' }}>{doc.cards.email}</a>
          </p>
        )}
      </div>
    </div>
  );
}

const lbl = { fontSize: '.8rem', fontWeight: '600', display: 'block', marginBottom: '.4rem', color: 'var(--fg)' } as const;

/** The /industries page: intro, numbers, one card per industry, the comparison, the process and the enquiry section. */
export default function IndustriesIndex({ doc, cards }: { doc: IndustriesPageDoc; cards: IndustryCardView[] }) {
  const { head, stats, difference, process, cta } = doc;
  const standard = cards.filter(c => !c.card.dark);
  const dark = cards.filter(c => c.card.dark);
  const rows = Array.from({ length: Math.ceil(standard.length / 3) }, (_, i) => standard.slice(i * 3, i * 3 + 3));
  return (
    <>
      <section className="page-head"><div className="page-head-bg"></div><div className="container">
        <div className="section-label fade-up fade-up-1">{head.label}</div>
        <h1 className="fade-up fade-up-2"><Rich text={head.title} /></h1>
        <p className="fade-up fade-up-3">{head.intro}</p>
      </div></section>

      {stats.length > 0 && (
        <section style={{ background: 'var(--bg2)', padding: '3rem 0', borderBottom: '1px solid var(--border)' }}><div className="container"><div className="stat-row">
          {stats.map((s, i) => <div className="stat-card" key={i}><div className="num">{s.value}</div><div className="lbl">{s.label}</div>{s.sub && <div className="sub">{s.sub}</div>}</div>)}
        </div></div></section>
      )}

      <section className="block"><div className="container"><div className="industries-layout">
        {/* Standard cards sit in rows of three (each row its own grid, as the page has always been built); dark featured cards get a final row. */}
        {rows.map((row, i) => <div className="industries-grid" style={{ marginBottom: '1.5rem' }} key={i}>{row.map(v => <Card key={v.slug} view={v} doc={doc} />)}</div>)}
        {dark.length > 0 && <div className="industries-grid">{dark.map(v => <Card key={v.slug} view={v} doc={doc} />)}</div>}
      </div></div></section>

      <section className="block" style={{ background: 'var(--bg2)' }}><div className="container">
        <div className="section-label">{difference.label}</div>
        <h2 className="section-title"><Rich text={difference.title} /></h2>
        <p className="section-intro">{difference.intro}</p>
        <div className="compare-grid"><Compare side={difference.bad} kind="bad" /><Compare side={difference.good} kind="good" /></div>
      </div></section>

      <section className="block"><div className="container">
        <div className="section-label">{process.label}</div>
        <h2 className="section-title" style={{ marginBottom: '2.5rem' }}><Rich text={process.title} /></h2>
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${process.steps.length},1fr)`, gap: '1rem' }}>
          {process.steps.map((s, i) => (
            <div key={i} style={{ background: 'var(--bg2)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '1.5rem', textAlign: 'center' }}>
              <div style={{ fontFamily: "'DM Serif Display',serif", fontSize: '2rem', color: 'var(--gold)', lineHeight: '1', marginBottom: '0.5rem' }}>{pad2(i + 1)}</div>
              <h4 style={{ fontSize: '0.85rem', fontWeight: '700', color: 'var(--fg)', marginBottom: '0.35rem' }}>{s.title}</h4>
              {s.body && <p style={{ fontSize: '0.78rem', color: 'var(--fg2)', lineHeight: '1.5', margin: '0' }}>{s.body}</p>}
            </div>
          ))}
        </div>
      </div></section>

      <section className="block" style={{ background: 'var(--bg2)' }} id="get-started"><div className="container">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '4rem', alignItems: 'start', maxWidth: '960px', margin: '0 auto' }}>
          <div>
            <div className="section-label">{cta.label}</div>
            <h2 className="section-title"><Rich text={cta.heading} /></h2>
            <p style={{ fontSize: '0.9rem', color: 'var(--fg2)', lineHeight: '1.8', marginBottom: '1.5rem' }}>{cta.text}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.875rem', color: 'var(--fg2)' }}>
              {cta.bullets.map((b, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <span style={{ color: 'var(--gold)' }}>{b.icon}</span>
                  {b.href ? <a href={b.href} style={{ color: 'var(--fg2)', textDecoration: 'none' }}>{b.text}</a> : <> {b.text}</>}
                </div>
              ))}
            </div>
          </div>
          <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', padding: '2.25rem', boxShadow: 'var(--shadow)' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: '700', color: 'var(--fg)', marginBottom: '0.35rem', letterSpacing: '-0.015em' }}>{cta.form_title}</h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--fg2)', marginBottom: '1.5rem' }}>{cta.form_intro}</p>
            <FormspreeForm id="brief" action={BRIEF_ENDPOINT} resetAfterMs={4000} style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
              <input type="hidden" name="_subject" value={cta.form_subject} />
              <div><label style={lbl}>Name *</label>{' '}<input type="text" name="name" required placeholder="Your full name" className="brief-field" /></div>
              <div><label style={lbl}>Work email *</label>{' '}<input type="email" name="email" required placeholder="you@company.com" className="brief-field" /></div>
              <div><label style={lbl}>{cta.select_label}</label>{' '}
                <select name="industry" required className="brief-field" defaultValue=""><option value="" disabled>{cta.select_placeholder}</option>{cta.options.map((o, i) => <option key={i}>{o}</option>)}</select>
              </div>
              <div><label style={lbl}>Project brief *</label><textarea name="brief" required rows={4} placeholder={cta.brief_placeholder} className="brief-field" /></div>
              <FormSubmit id="brief-submit-btn" className="btn" style={{ width: '100%', justifyContent: 'center', cursor: 'pointer' }} idle={cta.submit_label} busy="Sending…" retry={cta.submit_label} hideOnSuccess />
              <FormMessage kind="success" as="p" id="brief-success" style={{ display: 'none', fontSize: '.85rem', color: '#7ecb8f', textAlign: 'center', margin: '0' }}>{cta.success_message}</FormMessage>
              <FormMessage kind="error" as="p" id="brief-error" style={{ display: 'none', fontSize: '.85rem', color: '#e07070', textAlign: 'center', margin: '0' }}>{cta.error_message}</FormMessage>
              {cta.footnote && <p style={{ fontSize: '.72rem', color: 'var(--subtle)', textAlign: 'center', margin: '0' }}>{cta.footnote}</p>}
            </FormspreeForm>
          </div>
        </div>
      </div></section>
    </>
  );
}
