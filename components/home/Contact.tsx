/* eslint-disable @next/next/no-img-element */
import { FormspreeForm, FormSubmit, FormMessage } from '@/components/forms';
import type { ContactContent } from '@/lib/cms/homepage-spec';
import { TitleText, altStyle } from './parts';
import ChromeLink from '@/components/chrome/ChromeLink';

const field = { width: '100%', background: 'var(--bg2)', border: '1.5px solid var(--border)', borderRadius: '.625rem', padding: '.875rem 1.125rem', fontSize: '.875rem', color: 'var(--fg)', fontFamily: "'Sora',sans-serif", boxSizing: 'border-box', outline: 'none', transition: 'border-color 0.2s, background 0.2s' } as const;
const lbl = { fontSize: '.8125rem', fontWeight: '600', display: 'block', marginBottom: '.5rem', color: 'var(--fg)' } as const;

/**
 * The words around the enquiry form come from the CMS. The form itself (fields, where submissions go, success handling)
 * stays in code on purpose, so editing content can never break or redirect enquiries.
 */
export default function Contact({ c, alt }: { c: ContactContent; alt: boolean }) {
  return (
    <section className="block" id="Contact Us" style={altStyle(alt)}><div className="container">
      {c.label && <div className="section-label">{c.label}</div>}
      <h2 className="section-title" style={{ marginBottom: '.875rem' }}><TitleText t={c.title} /></h2>
      {c.intro && <p className="section-intro">{c.intro}</p>}
      <div className="grid-2" style={{ gap: '3.5rem', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {c.cards.map((card, i) => (
            <div className="card" key={i} style={{ display: 'flex', gap: '1.125rem', alignItems: 'flex-start' }}>
              {card.icon && <div style={{ fontSize: '1.375rem', flexShrink: '0', lineHeight: '1' }}>{card.icon}</div>}
              <div>
                <div style={{ fontWeight: '600', fontSize: '.9375rem', marginBottom: '.25rem', color: 'var(--fg)' }}>{card.title}</div>
                {card.link_text && card.link_href && <ChromeLink href={card.link_href} style={{ color: 'var(--gold)', fontSize: '.9rem', fontWeight: '500' }}>{card.link_text}</ChromeLink>}
                {card.body && <p style={card.link_text && card.link_href ? { fontSize: '.8125rem', marginTop: '.375rem' } : { fontSize: '.8125rem' }}>{card.body}</p>}
              </div>
            </div>
          ))}
          {c.image && <div className="card" style={{ overflow: 'hidden', padding: '0' }}><img src={c.image} alt={c.image_alt} loading="lazy" style={{ width: '100%', height: '200px', objectFit: 'cover' }} /></div>}
        </div>
        <div className="card" style={{ padding: '2.75rem' }}>
          {c.form_title && <h3 style={{ fontSize: '1.25rem', fontWeight: '600', letterSpacing: '-.015em', marginBottom: '.5rem', color: 'var(--fg)' }}>{c.form_title}</h3>}
          {c.form_intro && <p style={{ fontSize: '.9rem', marginBottom: '2rem' }}>{c.form_intro}</p>}
          <FormspreeForm id="brief" action="https://formspree.io/f/xnjllewe" resetAfterMs={4000} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <input type="hidden" name="_subject" value="New Project Brief — Diraflow" />
            <div><label style={lbl}>Name</label>{' '}<input type="text" name="name" required placeholder="Your full name" style={field} /></div>
            <div><label style={lbl}>Work email</label>{' '}<input type="email" name="email" required placeholder="you@company.com" style={field} /></div>
            <div><label style={lbl}>Project brief</label><textarea name="brief" required rows={5} placeholder="Use case, task type, volume, timeline..." style={{ ...field, resize: 'vertical', minHeight: '110px' }} /></div>
            <FormSubmit id="brief-submit-btn" className="btn" style={{ justifyContent: 'center', marginTop: '.5rem' }} idle="Send enquiry →" busy="Sending…" retry="Send enquiry →" hideOnSuccess />
            <FormMessage kind="success" as="p" id="brief-success" style={{ display: 'none', fontSize: '.85rem', color: '#7ecb8f', textAlign: 'center', margin: '0' }}>{c.success_message}</FormMessage>
            <FormMessage kind="error" as="p" id="brief-error" style={{ display: 'none', fontSize: '.85rem', color: '#e07070', textAlign: 'center', margin: '0' }}>{c.error_message}</FormMessage>
            {c.footnote && <p style={{ fontSize: '.75rem', color: 'var(--subtle)', textAlign: 'center', marginTop: '.25rem' }}>{c.footnote}</p>}
          </FormspreeForm>
        </div>
      </div>
    </div></section>
  );
}
