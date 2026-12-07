// Homepage content: the nine sections, the rules each must follow, and the validator.
// The same SPEC is written into the database migration (generated from this file), so the website, the admin
// forms and the database all enforce identical rules. Pure module (no framework imports).
import { isSafeUrl } from './site-config';

export const HOMEPAGE_KEYS = ['hero', 'what_we_do', 'case_studies', 'process', 'stats', 'philosophy', 'faq', 'contact', 'vision_mission'] as const;
export type HomepageKey = (typeof HOMEPAGE_KEYS)[number];

export const HOMEPAGE_LABEL: Record<HomepageKey, string> = {
  hero: 'Hero and ticker', what_we_do: 'What we do', case_studies: 'Case studies', process: 'How we work', stats: 'Numbers',
  philosophy: 'Philosophy', faq: 'FAQ', contact: 'Contact', vision_mission: 'Vision and mission',
};
export const HOMEPAGE_HELP: Record<HomepageKey, string> = {
  hero: 'The opening banner: headline, buttons, headline numbers, and the scrolling list of services under it.',
  what_we_do: 'A row of image tiles under a short introduction.',
  case_studies: 'One featured case study and up to two smaller ones.',
  process: 'The numbered steps of how a project runs, with a photo beside them.',
  stats: 'Four-up grid of headline numbers.',
  philosophy: 'A short statement with a photo and a bullet list.',
  faq: 'Questions and answers that open and close.',
  contact: 'The introduction, the information cards and the headings around the enquiry form. The form fields and where submissions go are not edited here.',
  vision_mission: 'The vision and mission cards and the row of values.',
};
/** Where each section starts out (gaps of 10 leave room for reordering). */
export const HOMEPAGE_DEFAULT_ORDER: Record<HomepageKey, number> = {
  hero: 10, what_we_do: 20, case_studies: 30, process: 40, stats: 50, philosophy: 60, faq: 70, contact: 80, vision_mission: 90,
};

// ---- Content types ---------------------------------------------------------------------------------------------------
export type Title = { before: string; em: string; after: string };
export type Cta = { text: string; href: string };
export type HeroContent = {
  video_sources: string[]; headline_start: string; headline_em: string; headline_highlight: string; description: string;
  primary_cta: Cta; secondary_cta: Cta;
  stats: { target: number; prefix: string; suffix: string; decimals: number; label: string }[];
  ticker: string[];
};
export type WhatWeDoContent = { label: string; title: Title; description: string; tiles: { image: string; alt: string; caption: string }[] };
export type CaseStudiesContent = {
  label: string; title: Title;
  items: { eyebrow: string; title: string; body: string; image: string; image_alt: string; stats: { value: string; label: string }[] }[];
};
export type ProcessContent = { label: string; title: Title; steps: { title: string; body: string }[]; image: string; image_alt: string };
export type StatsContent = { label: string; title: Title; items: { value: string; label: string; sub: string }[] };
export type PhilosophyContent = { label: string; title: Title; body: string; bullets: string[]; image: string; image_alt: string };
export type FaqContent = { label: string; title: Title; items: { q: string; a: string }[] };
export type ContactContent = {
  label: string; title: Title; intro: string;
  cards: { icon: string; title: string; body: string; link_text: string; link_href: string }[];
  image: string; image_alt: string; form_title: string; form_intro: string; success_message: string; error_message: string; footnote: string;
};
export type VisionMissionContent = {
  label: string; title: Title;
  vision: { label: string; heading: string; body: string }; mission: { label: string; heading: string; body: string };
  pillars: { icon: string; label: string }[];
};
export type HomepageContentMap = {
  hero: HeroContent; what_we_do: WhatWeDoContent; case_studies: CaseStudiesContent; process: ProcessContent; stats: StatsContent;
  philosophy: PhilosophyContent; faq: FaqContent; contact: ContactContent; vision_mission: VisionMissionContent;
};

// ---- The rules (data, so the database can run the very same checks) ------------------------------------------------------
export type SpecNode =
  | { t: 'text'; label: string; max: number; req?: boolean }
  | { t: 'link'; label: string; req?: boolean }
  | { t: 'asset'; label: string; req?: boolean }
  | { t: 'num'; label: string; min: number; max: number; int?: boolean; req?: boolean }
  | { t: 'rich'; label: string; max: number; req?: boolean }
  | { t: 'bool'; label: string }
  | { t: 'color'; label: string; req?: boolean }
  | { t: 'title'; label: string }
  | { t: 'cta'; label: string }
  | { t: 'obj'; label: string; fields: Record<string, SpecNode> }
  | { t: 'list'; label: string; min: number; max: number; item: SpecNode };

const text = (label: string, max: number, req = false): SpecNode => ({ t: 'text', label, max, ...(req ? { req: true } : {}) });
const link = (label: string, req = false): SpecNode => ({ t: 'link', label, ...(req ? { req: true } : {}) });
const asset = (label: string, req = false): SpecNode => ({ t: 'asset', label, ...(req ? { req: true } : {}) });
const title = (label = 'Heading'): SpecNode => ({ t: 'title', label });
const cta = (label: string): SpecNode => ({ t: 'cta', label });
const obj = (label: string, fields: Record<string, SpecNode>): SpecNode => ({ t: 'obj', label, fields });
const list = (label: string, min: number, max: number, item: SpecNode): SpecNode => ({ t: 'list', label, min, max, item });
const sectionLabel = text('Small label above the heading', 60);

export const HOMEPAGE_SPEC: Record<HomepageKey, SpecNode> = {
  hero: obj('Hero', {
    video_sources: list('Background video', 0, 3, asset('Video address', true)),
    headline_start: text('Headline', 120, true), headline_em: text('Headline, italic part', 60), headline_highlight: text('Headline, highlighted part', 60),
    description: text('Description', 600),
    primary_cta: cta('Main button'), secondary_cta: cta('Second button'),
    stats: list('Headline number', 0, 6, obj('Headline number', {
      target: { t: 'num', label: 'Number', min: 0, max: 1000000, req: true }, prefix: text('Before the number', 4), suffix: text('After the number', 6),
      decimals: { t: 'num', label: 'Decimal places', min: 0, max: 2, int: true }, label: text('Caption', 60, true) })),
    ticker: list('Ticker item', 0, 20, text('Ticker item', 40, true)),
  }),
  what_we_do: obj('What we do', {
    label: sectionLabel, title: title(), description: text('Description', 400),
    tiles: list('Tile', 2, 4, obj('Tile', { image: asset('Image', true), alt: text('Image description', 120), caption: text('Caption', 60, true) })),
  }),
  case_studies: obj('Case studies', {
    label: sectionLabel, title: title(),
    items: list('Case study', 1, 3, obj('Case study', {
      eyebrow: text('Small label', 40), title: text('Title', 160, true), body: text('Summary', 500), image: asset('Image'), image_alt: text('Image description', 120),
      stats: list('Result', 0, 4, obj('Result', { value: text('Figure', 12, true), label: text('Caption', 40, true) })) })),
  }),
  process: obj('How we work', {
    label: sectionLabel, title: title(),
    steps: list('Step', 1, 8, obj('Step', { title: text('Title', 80, true), body: text('Description', 400) })),
    image: asset('Image'), image_alt: text('Image description', 120),
  }),
  stats: obj('Numbers', {
    label: sectionLabel, title: title(),
    items: list('Number', 1, 8, obj('Number', { value: text('Figure', 12, true), label: text('Caption', 80, true), sub: text('Detail line', 120) })),
  }),
  philosophy: obj('Philosophy', {
    label: sectionLabel, title: title(), body: text('Paragraph', 600), bullets: list('Bullet', 0, 8, text('Bullet', 200, true)),
    image: asset('Image'), image_alt: text('Image description', 120),
  }),
  faq: obj('FAQ', {
    label: sectionLabel, title: title(),
    items: list('Question', 1, 30, obj('Question', { q: text('Question', 200, true), a: text('Answer', 1500, true) })),
  }),
  contact: obj('Contact', {
    label: sectionLabel, title: title(), intro: text('Introduction', 300),
    cards: list('Card', 0, 4, obj('Card', {
      icon: text('Icon', 8), title: text('Title', 60, true), body: text('Text', 300), link_text: text('Link text', 80), link_href: link('Link address') })),
    image: asset('Image'), image_alt: text('Image description', 120),
    form_title: text('Form heading', 80), form_intro: text('Form introduction', 300),
    success_message: text('Success message', 200), error_message: text('Error message', 200), footnote: text('Small print under the form', 120),
  }),
  vision_mission: obj('Vision and mission', {
    label: sectionLabel, title: title(),
    vision: obj('Vision', { label: text('Label', 30), heading: text('Heading', 160, true), body: text('Text', 500) }),
    mission: obj('Mission', { label: text('Label', 30), heading: text('Heading', 160, true), body: text('Text', 500) }),
    pillars: list('Value', 0, 8, obj('Value', { icon: text('Icon', 8), label: text('Name', 30, true) })),
  }),
};

// ---- Validator (the database runs the same checks from the same SPEC) -------------------------------------------------
/** Text that may contain only <em>, <strong> and <br> formatting. Anything else with < or > is refused. */
export const RICH_STRIP = /<\/?(em|strong)>|<br\s*\/?>/gi;
/**
 * An image or video address: a /path (plain spaces allowed, because existing folders such as "/audio annotation/" have them)
 * or an https:// address. Control characters, backslashes, // and every other scheme are refused.
 */
export const isSafeMedia = (u: unknown): u is string =>
  typeof u === 'string' && u.length >= 1 && u.length <= 500 && !/[\u0000-\u001f\u007f\\]/.test(u) && (/^\/(?!\/)/.test(u) || /^https:\/\/[^/\s]+/i.test(u));
export const isRichText = (v: string) => !/[<>]/.test(v.replace(RICH_STRIP, ''));
const CHANNEL = '(25[0-5]|2[0-4][0-9]|1?[0-9]?[0-9])';
/** #rrggbb or rgb()/rgba(): the only colors allowed in styles. */
export const isSafeColor = (v: unknown): v is string =>
  typeof v === 'string' && (/^#[0-9a-fA-F]{6}$/.test(v) || new RegExp(`^rgba?\\(\\s*${CHANNEL}\\s*,\\s*${CHANNEL}\\s*,\\s*${CHANNEL}\\s*(,\\s*(0|1|0?\\.[0-9]{1,3})\\s*)?\\)$`).test(v));

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const blank = (v: unknown) => v === undefined || v === null || v === '';

function check(v: unknown, n: SpecNode, label: string): string | null {
  switch (n.t) {
    case 'text': {
      if (v === undefined || v === null) return n.req ? `${label} is required.` : null;
      if (typeof v !== 'string') return `${label} must be text.`;
      if (n.req && v.trim() === '') return `${label} is required.`;
      if (v.length > n.max) return `${label} must be ${n.max} characters or fewer.`;
      return null;
    }
    case 'link':
      if (blank(v)) return n.req ? `${label} is required.` : null;
      return isSafeUrl(v) ? null : `${label} must start with / or https:// (or be a #anchor, mailto: or tel: link).`;
    case 'asset':
      if (blank(v)) return n.req ? `${label} is required.` : null;
      return isSafeMedia(v) ? null : `${label} must be a path starting with / or an https:// address.`;
    case 'num': {
      if (v === undefined || v === null) return n.req ? `${label} is required.` : null;
      if (typeof v !== 'number' || !Number.isFinite(v)) return `${label} must be a number.`;
      if (n.int && !Number.isInteger(v)) return `${label} must be a whole number.`;
      if (v < n.min || v > n.max) return `${label} must be between ${n.min} and ${n.max}.`;
      return null;
    }
    case 'rich': {
      if (v === undefined || v === null) return n.req ? `${label} is required.` : null;
      if (typeof v !== 'string') return `${label} must be text.`;
      if (n.req && v.trim() === '') return `${label} is required.`;
      if (v.length > n.max) return `${label} must be ${n.max} characters or fewer.`;
      return isRichText(v) ? null : `${label} can only use <em>, <strong> and <br> formatting.`;
    }
    case 'bool':
      return v === undefined || v === null || typeof v === 'boolean' ? null : `${label} must be on or off.`;
    case 'color':
      if (blank(v)) return n.req ? `${label} is required.` : null;
      return isSafeColor(v) ? null : `${label} must be a color like #c8922a or rgba(200,146,42,0.16).`;
    case 'title': {
      if (v === undefined || v === null) return `${label} is required.`;
      if (!isObj(v)) return `${label} is not valid.`;
      for (const k of ['before', 'em', 'after'] as const) {
        const x = v[k];
        if (x === undefined || x === null) continue;
        if (typeof x !== 'string') return `${label} must be text.`;
        if (x.length > 120) return `${label} must be 120 characters or fewer.`;
      }
      return ['before', 'em', 'after'].every(k => String(v[k] ?? '').trim() === '') ? `${label} is required.` : null;
    }
    case 'cta': {
      if (v === undefined || v === null) return null;
      if (!isObj(v)) return `${label} is not valid.`;
      const e = check(v.text, { t: 'text', label: `${label} text`, max: 40 }, `${label} text`)
        || check(v.href, { t: 'link', label: `${label} address` }, `${label} address`);
      if (e) return e;
      return String(v.text ?? '').trim() !== '' && blank(v.href) ? `${label} needs a destination.` : null;
    }
    case 'obj': {
      if (v !== undefined && v !== null && !isObj(v)) return `${label} is not valid.`;
      return checkFields((v ?? {}) as Record<string, unknown>, n.fields, label);
    }
    case 'list': {
      if (v !== undefined && v !== null && !Array.isArray(v)) return `${label} must be a list.`;
      const a = (v ?? []) as unknown[];
      if (a.length < n.min) return `${label}: add at least ${n.min}.`;
      if (a.length > n.max) return `${label}: at most ${n.max} items.`;
      for (const [i, it] of a.entries()) {
        // Items are numbered ("Tile 2"); fields inside an item read "Tile 2: Caption is required."
        const item = n.item;
        const itemLabel = `${n.item.label} ${i + 1}`;
        const e = item.t === 'obj'
          ? (isObj(it) ? checkFields(it, item.fields, itemLabel) : `${itemLabel} is not valid.`)
          : check(it, item, itemLabel);
        if (e) return e;
      }
      return null;
    }
  }
}
function checkFields(o: Record<string, unknown>, fields: Record<string, SpecNode>, prefix: string): string | null {
  for (const [k, f] of Object.entries(fields)) {
    const e = check(o[k], f, prefix ? `${prefix}: ${f.label}` : f.label);
    if (e) return e;
  }
  return null;
}


/**
 * Fills in every field the rules know about, so code (and forms) can rely on text being text, lists being lists and
 * switches being true/false even when stored content predates a newer field. Run it on content that already passed
 * validation. Fields the rules do not describe are dropped.
 */
export function fillSpec<T = unknown>(node: SpecNode, v: unknown): T {
  const out = (x: unknown) => x as T;
  switch (node.t) {
    case 'text': case 'rich': case 'link': case 'asset': case 'color':
      return out(typeof v === 'string' ? v : '');
    case 'bool':
      return out(v === true);
    case 'num':
      return out(typeof v === 'number' && Number.isFinite(v) ? v : node.min > 0 ? node.min : 0);
    case 'title': {
      const o = isObj(v) ? v : {};
      return out({ before: typeof o.before === 'string' ? o.before : '', em: typeof o.em === 'string' ? o.em : '', after: typeof o.after === 'string' ? o.after : '' });
    }
    case 'cta': {
      const o = isObj(v) ? v : {};
      return out({ text: typeof o.text === 'string' ? o.text : '', href: typeof o.href === 'string' ? o.href : '' });
    }
    case 'obj': {
      const o = isObj(v) ? v : {};
      return out(Object.fromEntries(Object.entries(node.fields).map(([k, f]) => [k, fillSpec(f, o[k])])));
    }
    case 'list':
      return out(Array.isArray(v) ? v.map(it => fillSpec(node.item, it)) : []);
  }
}

/** Validates any value against any spec node (used by the solutions, industries and page documents). */
export function validateWithSpec(spec: SpecNode, v: unknown, label = ''): string | null {
  if (spec.t === 'obj') {
    if (!isObj(v)) return 'The content is not valid.';
    if (JSON.stringify(v).length > 65536) return 'This content is too large (64 KB at most).';
    return checkFields(v, spec.fields, label);
  }
  return check(v, spec, label || spec.label);
}

/** First problem written for editors, or null when the section content is valid. */
export function validateHomepageContent(key: HomepageKey, v: unknown): string | null {
  if (!isObj(v)) return 'The content is not valid.';
  if (JSON.stringify(v).length > 65536) return 'This section is too large (64 KB at most).';
  const spec = HOMEPAGE_SPEC[key];
  if (spec.t !== 'obj') return null;
  return checkFields(v, spec.fields, '');
}
