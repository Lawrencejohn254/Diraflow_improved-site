// Global site content (brand, navigation, footer, announcement): shapes, defaults, validation.
// Pure module: used by the public site (to render safely), the admin forms (to validate) and the tests.
// The database enforces the same rules (cms_private.validate_setting); keep the two in step.

export const SETTING_KEYS = ['site', 'navigation', 'footer', 'announcement'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];
/** Drafts are stored beside the live value under `<key>_draft` and are never public. */
export const draftKey = (k: SettingKey) => `${k}_draft`;

export const SOCIAL_PLATFORMS = ['linkedin', 'x', 'facebook', 'instagram'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

export type SocialLink = { platform: SocialPlatform; url: string; /** show in the mobile menu */ drawer?: boolean };
export type SiteSettings = {
  name: string; tagline: string; logo_url: string; logo_alt: string;
  contact_email: string; contact_phone: string; contact_address: string;
  socials: SocialLink[];
};
export type NavLink = { label: string; href: string; icon?: string; new_tab?: boolean; visible?: boolean };
export type NavigationSettings = { links: NavLink[]; cta: { label: string; href: string; visible?: boolean }; drawer_cta_label: string };
export type FooterColumn = { title: string; links: NavLink[] };
export type FooterSettings = { blurb: string; columns: FooterColumn[]; legal_links: NavLink[]; copyright: string };
export const ANNOUNCEMENT_TONES = ['info', 'success', 'warning'] as const;
export type AnnouncementSettings = {
  enabled: boolean; text: string; link_label: string; link_url: string;
  tone: (typeof ANNOUNCEMENT_TONES)[number]; dismissible: boolean; starts_at: string | null; ends_at: string | null;
};
export type SettingValueMap = { site: SiteSettings; navigation: NavigationSettings; footer: FooterSettings; announcement: AnnouncementSettings };

export const SETTING_LABEL: Record<SettingKey, string> = {
  site: 'Brand and contact', navigation: 'Navigation', footer: 'Footer', announcement: 'Announcement banner',
};

// ---- Defaults: exactly what the site shows today (copied from the original header, menu and footer) -------------
export const DEFAULT_SITE: SiteSettings = {
  name: 'Diraflow', tagline: 'Training data for frontier AI', logo_url: '/assets/logo.jpg', logo_alt: 'Diraflow',
  contact_email: '', contact_phone: '', contact_address: '',
  socials: [
    { platform: 'linkedin', url: 'https://www.linkedin.com/company/diraflow/', drawer: true },
    { platform: 'x', url: 'https://x.com/diraflow_', drawer: true },
    { platform: 'facebook', url: 'https://www.facebook.com/share/1HHQD7LH2U/', drawer: false },
    { platform: 'instagram', url: 'https://www.instagram.com/diraflow_?utm_source=qr&igsh=MTVkdHRwem92dHQ4cQ==', drawer: true },
  ],
};
export const DEFAULT_NAVIGATION: NavigationSettings = {
  links: [
    { label: 'Home', href: '/', icon: '🏠' }, { label: 'Solutions', href: '/solutions', icon: '⚙️' },
    { label: 'Industries', href: '/industries', icon: '🏭' }, { label: 'Blog', href: '/blog', icon: '✍️' },
    { label: 'Careers', href: '/careers', icon: '💼' }, { label: 'Contact Us', href: '/contact', icon: '✉️' },
    { label: 'Our Team', href: '/team', icon: '🏢' }, { label: 'Report Concerns', href: '/report', icon: '🛡️' },
  ],
  cta: { label: 'Talk to us', href: '/contact' },
  drawer_cta_label: 'Talk to an expert →',
};
export const DEFAULT_FOOTER: FooterSettings = {
  blurb: 'Premium training data for AI agents and LLMs. Built by experts, trusted by frontier AI teams worldwide.',
  columns: [
    { title: 'Solutions', links: [
      { label: 'Environment Generation', href: '/solutions#environment' }, { label: 'Agentic Datasets', href: '/solutions#agentic' },
      { label: 'Red-Teaming', href: '/solutions#redteaming' }, { label: 'RLHF & Preference', href: '/solutions#rlhf' } ] },
    { title: 'Company', links: [
      { label: 'Blog', href: '/blog' }, { label: 'Careers', href: '/careers' }, { label: 'FAQ', href: '/#faq' },
      { label: 'Industries', href: '/industries' }, { label: 'Contact Us', href: '/contact' } ] },
  ],
  legal_links: [{ label: 'Code of Conduct', href: '/code-of-conduct' }, { label: 'Privacy Policy', href: '/privacy-policy' }],
  copyright: '© {year} Diraflow AI. All rights reserved.',
};
export const DEFAULT_ANNOUNCEMENT: AnnouncementSettings = {
  enabled: false, text: '', link_label: '', link_url: '', tone: 'info', dismissible: true, starts_at: null, ends_at: null,
};
export const DEFAULTS: SettingValueMap = { site: DEFAULT_SITE, navigation: DEFAULT_NAVIGATION, footer: DEFAULT_FOOTER, announcement: DEFAULT_ANNOUNCEMENT };

// ---- Link safety -------------------------------------------------------------------------------------------------
/** Same-site path, #anchor, https, mailto or tel. Blocks javascript:, data:, protocol-relative (//) and backslash tricks. */
export function isSafeUrl(u: unknown): u is string {
  if (typeof u !== 'string' || u.length < 1 || u.length > 500) return false;
  if (/[\s\u0000-\u001f\\]/.test(u)) return false;
  return /^\/(?!\/)/.test(u) || /^#[A-Za-z0-9_-]+$/.test(u) || /^https:\/\/[^/\s]+/i.test(u)
    || /^mailto:[^\s@]+@[^\s@]+$/i.test(u) || /^tel:[+0-9().-]{3,30}$/.test(u);
}
/** Images: same-site path or https only. */
export const isSafeAssetUrl = (u: unknown): u is string => isSafeUrl(u) && (/^\/(?!\/)/.test(u) || /^https:\/\//i.test(u));

export type LinkKind = 'internal' | 'hash' | 'external' | 'other';
export function linkKind(href: string): LinkKind {
  if (/^\/(?!\/)/.test(href)) return 'internal';
  if (href.startsWith('#')) return 'hash';
  if (/^https:/i.test(href)) return 'external';
  return 'other';
}

// ---- Validation (first problem, written for editors; null = valid) ----------------------------------------------------
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function text(o: Record<string, unknown>, f: string, label: string, max: number, required = false): string | null {
  const v = o[f];
  if (v === undefined || v === null) return required ? `${label} is required.` : null;
  if (typeof v !== 'string') return `${label} must be text.`;
  if (required && v.trim() === '') return `${label} is required.`;
  if (v.length > max) return `${label} must be ${max} characters or fewer.`;
  return null;
}
function bool(o: Record<string, unknown>, f: string, label: string): string | null {
  return o[f] === undefined || o[f] === null || typeof o[f] === 'boolean' ? null : `${label} must be on or off.`;
}
function url(o: Record<string, unknown>, f: string, label: string, required: boolean): string | null {
  const v = o[f];
  if (v === undefined || v === null || v === '') return required ? `${label} is required.` : null;
  return isSafeUrl(v) ? null : `${label} must start with / or https:// (or be a #anchor, mailto: or tel: link).`;
}
function link(l: unknown, label: string): string | null {
  if (!isObj(l)) return `${label} is not valid.`;
  return text(l, 'label', `${label} text`, 40, true) || url(l, 'href', `${label} address`, true) || text(l, 'icon', `${label} icon`, 8)
    || bool(l, 'new_tab', `${label} "open in new tab"`) || bool(l, 'visible', `${label} visibility`);
}
function links(arr: unknown, label: string, max: number): string | null {
  if (arr === undefined || arr === null) return null;
  if (!Array.isArray(arr)) return `${label} must be a list.`;
  if (arr.length > max) return `${label}: at most ${max} links.`;
  for (const [i, l] of arr.entries()) { const e = link(l, `${label} link ${i + 1}`); if (e) return e; }
  return null;
}
const validDate = (v: unknown) => v === null || v === undefined || v === '' || (typeof v === 'string' && !Number.isNaN(Date.parse(v)));

export function validateSetting(key: SettingKey, v: unknown): string | null {
  if (!isObj(v)) return 'The settings are not valid.';
  switch (key) {
    case 'site': {
      const e = text(v, 'name', 'Site name', 80, true) || text(v, 'tagline', 'Tagline', 120) || text(v, 'logo_url', 'Logo', 500, true)
        || text(v, 'logo_alt', 'Logo description', 120) || text(v, 'contact_email', 'Contact email', 120)
        || text(v, 'contact_phone', 'Contact phone', 40) || text(v, 'contact_address', 'Address', 200);
      if (e) return e;
      if (!isSafeAssetUrl(v.logo_url)) return 'The logo must be a path starting with / or an https:// address.';
      if (v.contact_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(v.contact_email))) return 'Enter a valid contact email address.';
      if (v.contact_phone && !/^[0-9+()\-. ]*$/.test(String(v.contact_phone))) return 'The phone number can only contain digits, spaces and + ( ) - .';
      const s = v.socials;
      if (s === undefined || s === null) return null;
      if (!Array.isArray(s)) return 'Social links must be a list.';
      if (s.length > 8) return 'At most 8 social links.';
      const seen = new Set<string>();
      for (const [i, x] of s.entries()) {
        if (!isObj(x) || !SOCIAL_PLATFORMS.includes(x.platform as SocialPlatform)) return `Social link ${i + 1} needs a platform.`;
        if (seen.has(String(x.platform))) return 'Each social platform can only be added once.';
        seen.add(String(x.platform));
        if (typeof x.url !== 'string' || x.url.length > 300 || !/^https:\/\//i.test(x.url) || !isSafeUrl(x.url)) return `Social link ${i + 1} must be an https:// address.`;
        const b = bool(x, 'drawer', `Social link ${i + 1} menu setting`); if (b) return b;
      }
      return null;
    }
    case 'navigation': {
      const e = links(v.links, 'Menu', 10) || text(v, 'drawer_cta_label', 'Menu button text', 60);
      if (e) return e;
      if (v.cta !== undefined && v.cta !== null) {
        if (!isObj(v.cta)) return 'The header button is not valid.';
        return text(v.cta, 'label', 'Header button text', 40, true) || url(v.cta, 'href', 'Header button address', true) || bool(v.cta, 'visible', 'Header button visibility');
      }
      return null;
    }
    case 'footer': {
      const e = text(v, 'blurb', 'Footer description', 300) || text(v, 'copyright', 'Copyright line', 150) || links(v.legal_links, 'Legal', 6);
      if (e) return e;
      const c = v.columns;
      if (c === undefined || c === null) return null;
      if (!Array.isArray(c)) return 'Footer columns must be a list.';
      if (c.length > 3) return 'At most 3 footer columns.';
      for (const [i, col] of c.entries()) {
        if (!isObj(col)) return `Footer column ${i + 1} is not valid.`;
        const ce = text(col, 'title', `Footer column ${i + 1} title`, 40, true) || links(col.links, `Footer column ${i + 1}`, 10);
        if (ce) return ce;
      }
      return null;
    }
    case 'announcement': {
      const e = bool(v, 'enabled', 'Banner on/off') || text(v, 'text', 'Banner text', 200, v.enabled === true)
        || text(v, 'link_label', 'Banner link text', 40) || url(v, 'link_url', 'Banner link address', false) || bool(v, 'dismissible', 'Dismissible');
      if (e) return e;
      if (v.tone !== undefined && !ANNOUNCEMENT_TONES.includes(v.tone as (typeof ANNOUNCEMENT_TONES)[number])) return 'Choose a banner style.';
      if (v.link_url && !String(v.link_label ?? '').trim()) return 'Add link text for the banner link.';
      if (!validDate(v.starts_at) || !validDate(v.ends_at)) return 'The banner dates are not valid.';
      if (v.starts_at && v.ends_at && Date.parse(String(v.ends_at)) <= Date.parse(String(v.starts_at))) return 'The banner must end after it starts.';
      return null;
    }
  }
}

/** For rendering: a stored value if it passes validation, otherwise the built-in default, so the site never breaks. */
export function parseSetting<K extends SettingKey>(key: K, raw: unknown): SettingValueMap[K] {
  return (raw !== undefined && raw !== null && validateSetting(key, raw) === null ? raw : DEFAULTS[key]) as SettingValueMap[K];
}

// ---- Render helpers -----------------------------------------------------------------------------------------------
export const visibleLinks = (l: NavLink[] | undefined): NavLink[] => (l ?? []).filter(x => x.visible !== false);
export const formatCopyright = (tpl: string, year: number) => tpl.replaceAll('{year}', String(year));

export function announcementActive(a: AnnouncementSettings, now: number = Date.now()): boolean {
  if (!a.enabled || !a.text.trim()) return false;
  if (a.starts_at && now < Date.parse(a.starts_at)) return false;
  if (a.ends_at && now >= Date.parse(a.ends_at)) return false;
  return true;
}
