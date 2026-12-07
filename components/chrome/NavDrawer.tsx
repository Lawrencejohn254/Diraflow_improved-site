'use client';
/* eslint-disable @next/next/no-img-element */
import Link from 'next/link';
import { linkKind, type NavigationSettings, type SiteSettings } from '@/lib/cms/site-config';
import ChromeLink from './ChromeLink';
import SocialIconLink from './SocialIcons';

export type ChromeProps = {
  site: SiteSettings; navigation: NavigationSettings; copyright: string;
  active: (href: string) => boolean; drawerOpen: boolean; openDrawer: () => void; closeDrawer: () => void;
};

/** Only plain same-site pages can be "current"; anchors and external links never highlight. */
const isCurrent = (p: ChromeProps, href: string) => linkKind(href) === 'internal' && !/[#?]/.test(href) && p.active(href);

export function Nav(p: ChromeProps) {
  const { site, navigation: nav } = p;
  return (
    <nav className="top"><div className="container inner">
      <Link href="/" className="brand">
        <img src={site.logo_url} alt={site.logo_alt} className="nav-logo-img nav-logo-transparent" />{' '}
        <span className="brand-text"><span className="brand-name">{site.name}</span>{' '}{site.tagline && <span className="brand-tagline">{site.tagline}</span>}</span>
      </Link>
      <ul>{nav.links.map(l => (
        <li key={l.label + l.href}><ChromeLink href={l.href} newTab={l.new_tab} className={isCurrent(p, l.href) ? 'active' : undefined}>{l.label}</ChromeLink></li>
      ))}</ul>
      <div className="nav-right">
        {nav.cta.visible !== false && nav.cta.label && <><ChromeLink href={nav.cta.href} className="btn btn-sm">{nav.cta.label}</ChromeLink>{' '}</>}
        <button className={'hamburger' + (p.drawerOpen ? ' open' : '')} id="hamburger-btn" aria-label="Open menu" onClick={p.openDrawer}><span></span>{' '}<span></span>{' '}<span></span></button>
      </div>
    </div></nav>
  );
}

export function Drawer(p: ChromeProps) {
  const { site, navigation: nav } = p;
  const socials = site.socials.filter(s => s.drawer !== false);
  return (
    <>
      <div className={'drawer-overlay' + (p.drawerOpen ? ' open' : '')} id="drawer-overlay" onClick={p.closeDrawer}></div>
      <div className={'drawer' + (p.drawerOpen ? ' open' : '')} id="drawer">
        <div className="drawer-header">
          <div className="drawer-brand"><img src={site.logo_url} alt={site.logo_alt} className="nav-logo-img" />{' '}<span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{site.name}</span></div>
          <button className="drawer-close" onClick={p.closeDrawer} aria-label="Close menu">✕</button>
        </div>
        <nav className="drawer-nav">{nav.links.map(l => (
          <ChromeLink key={l.label + l.href} href={l.href} newTab={l.new_tab} className={'drawer-link' + (isCurrent(p, l.href) ? ' active' : '')} onClick={p.closeDrawer}>
            {l.icon && <span className="drawer-icon">{l.icon}</span>} {l.label}
          </ChromeLink>
        ))}</nav>
        <div className="drawer-footer">
          {nav.cta.visible !== false && nav.drawer_cta_label && <ChromeLink href={nav.cta.href} className="drawer-cta" onClick={p.closeDrawer}>{nav.drawer_cta_label}</ChromeLink>}
          {socials.length > 0 && <div className="drawer-socials">{socials.map(s => <SocialIconLink key={s.platform} social={s} variant="drawer" />)}</div>}
          {p.copyright && <p style={{ fontSize: '0.7rem', color: 'var(--fg2, #888)', textAlign: 'center', marginTop: '0.75rem' }}>{p.copyright}</p>}
        </div>
      </div>
    </>
  );
}
