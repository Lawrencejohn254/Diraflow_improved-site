/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import type { FooterSettings, SiteSettings } from '@/lib/cms/site-config';
import ChromeLink from './chrome/ChromeLink';
import SocialIconLink from './chrome/SocialIcons';

const dot = <span style={{ color: 'var(--subtle)', fontSize: '.8125rem' }}>·</span>;

/** Site footer. Content comes from Admin → Website → Site settings. */
export default function SiteFooter({ site, footer, copyright }: { site: SiteSettings; footer: FooterSettings; copyright: string }) {
  const hasContact = !!(site.contact_email || site.contact_phone || site.contact_address);
  return (
    <footer><div className="container">
      <div className="footer-grid">
        <div className="footer-brand">
          <Link href="/" className="brand" style={{ display: 'inline-flex', gap: '.625rem', alignItems: 'center', fontWeight: 700, fontSize: '1.125rem', letterSpacing: '-.025em', marginBottom: '1rem' }}>
            <img src={site.logo_url} alt={site.logo_alt} className="nav-logo-img nav-logo-transparent" />
          </Link>
          {footer.blurb && <p>{footer.blurb}</p>}
          {hasContact && (
            <ul style={{ listStyle: 'none', padding: 0, margin: '1rem 0 0', fontSize: '.875rem', lineHeight: 1.8, color: 'var(--muted)' }}>
              {site.contact_email && <li><a href={`mailto:${site.contact_email}`}>{site.contact_email}</a></li>}
              {site.contact_phone && <li><a href={`tel:${site.contact_phone.replace(/[^0-9+]/g, '')}`}>{site.contact_phone}</a></li>}
              {site.contact_address && <li>{site.contact_address}</li>}
            </ul>
          )}
          {site.socials.length > 0 && (
            <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', marginTop: '1.25rem', flexWrap: 'wrap' }}>
              {site.socials.map(s => <SocialIconLink key={s.platform} social={s} variant="footer" />)}
            </div>
          )}
        </div>
        {footer.columns.map(col => (
          <div className="footer-col" key={col.title}>
            <h4>{col.title}</h4>
            <ul>{col.links.map(l => <li key={l.label + l.href}><ChromeLink href={l.href} newTab={l.new_tab}>{l.label}</ChromeLink></li>)}</ul>
          </div>
        ))}
      </div>
      {(copyright || footer.legal_links.length > 0) && (
        <div className="footer-bottom">
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
            {copyright && <p>{copyright}</p>}
            {footer.legal_links.map((l, i) => (
              <span key={l.label + l.href} style={{ display: 'contents' }}>
                {(copyright || i > 0) && dot}{' '}
                <ChromeLink href={l.href} newTab={l.new_tab} className="footer-legal-link" style={{ fontSize: '.8125rem', color: 'var(--subtle)', textDecoration: 'none', transition: 'color 0.2s' }}>{l.label}</ChromeLink>{' '}
              </span>
            ))}
          </div>
        </div>
      )}
    </div></footer>
  );
}
