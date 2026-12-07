// Solutions and Industries: content shapes, the rules each must follow, and validators.
// The same SPEC is written into the database migration (generated from this file), so the website, the admin forms
// and the database all enforce identical rules. Pure module (no framework imports).
import { validateWithSpec, type SpecNode } from './homepage-spec';

/** Names that already belong to real pages. A new solution page cannot use one. */
export const RESERVED_SLUGS = [
  'solutions', 'industries', 'blog', 'blog-posts', 'careers', 'code-of-conduct', 'contact', 'privacy-policy', 'report', 'team',
  'p', 'admin', 'admin-legacy', 'api', 'industry-detail', 'healthcare-life-sciences', 'image-annotation', 'data-classification', 'assets', 'legacy',
] as const;

// ---- Types -----------------------------------------------------------------------------------------------------------
export type CompareSide = { label: string; heading: string; items: string[] };
export type CtaBullet = { icon: string; text: string; href: string };
export type FormCta = {
  label: string; heading: string; text: string; bullets: CtaBullet[];
  form_title: string; form_intro: string; form_subject: string; select_label: string; select_placeholder: string; options: string[];
  brief_placeholder: string; submit_label: string; success_message: string; error_message: string; footnote: string;
};
export type SolutionCard = { icon: string; title: string; summary: string; image: string; image_alt: string; badge: string };
export type SolutionPageContent = {
  meta: { title: string; description: string; og_title: string; og_description: string };
  head: { label: string; title: string; intro: string };
  back_label: string;
  types: { label: string; heading: string; intro: string; items: { reverse: boolean; title: string; image: string; image_alt: string; description: string; use_cases: string }[] };
  quality: { label: string; heading: string; intro: string; bad: CompareSide; good: CompareSide };
  cta: FormCta;
};
export type IndustryCard = {
  icon: string; title: string; summary: string; image: string; image_alt: string; tags: string[]; features: string[]; link: string;
  /** Dark featured style; dark cards sit in their own row under the standard grid. */
  dark: boolean; cta_label: string; show_email: boolean;
};
export type IndustryDetail = {
  title: string; intro: string; image: string; accent: string; accent_soft: string; bullets: string[]; chips: string[];
  impact_title: string; impact_text: string; pillars: { heading: string; text: string }[];
};
export type SolutionsPageDoc = {
  head: { label: string; title: string; intro: string };
  list: { label: string; heading: string; intro: string; card_link_label: string };
  quality: { label: string; heading: string; intro: string; bad: CompareSide; good: CompareSide };
  cta: FormCta;
};
export type IndustriesPageDoc = {
  head: { label: string; title: string; intro: string };
  stats: { value: string; label: string; sub: string }[];
  cards: { quote_label: string; more_label: string; email_prefix: string; email: string };
  difference: { label: string; title: string; intro: string; bad: CompareSide; good: CompareSide };
  process: { label: string; title: string; steps: { title: string; body: string }[] };
  cta: FormCta;
  detail: { back_label: string; eyebrow: string; pillars_heading: string; why_title: string; why_text: string };
};

export type SolutionRow = { slug: string; kind: 'template' | 'custom'; display_order: number; card: SolutionCard; page: SolutionPageContent | Record<string, never> };
export type IndustryRow = { slug: string; display_order: number; show_card: boolean; card: IndustryCard; detail: IndustryDetail };

// ---- Rules -----------------------------------------------------------------------------------------------------------
const text = (label: string, max: number, req = false): SpecNode => ({ t: 'text', label, max, ...(req ? { req: true } : {}) });
const rich = (label: string, max: number, req = false): SpecNode => ({ t: 'rich', label, max, ...(req ? { req: true } : {}) });
const link = (label: string, req = false): SpecNode => ({ t: 'link', label, ...(req ? { req: true } : {}) });
const asset = (label: string, req = false): SpecNode => ({ t: 'asset', label, ...(req ? { req: true } : {}) });
const bool = (label: string): SpecNode => ({ t: 'bool', label });
const color = (label: string, req = false): SpecNode => ({ t: 'color', label, ...(req ? { req: true } : {}) });
const obj = (label: string, fields: Record<string, SpecNode>): SpecNode => ({ t: 'obj', label, fields });
const list = (label: string, min: number, max: number, item: SpecNode): SpecNode => ({ t: 'list', label, min, max, item });
const sectionLabel = text('Small label above the heading', 60);

const compareSide = (label: string): SpecNode => obj(label, {
  label: text('Label', 60), heading: text('Heading', 120), items: list('Point', 1, 10, text('Point', 200, true)),
});
const quality = (): Record<string, SpecNode> => ({
  label: sectionLabel, heading: rich('Heading', 200), intro: text('Introduction', 500), bad: compareSide('The weaker option'), good: compareSide('Your standard'),
});
const formCta = (): SpecNode => obj('Enquiry section', {
  label: sectionLabel, heading: rich('Heading', 200), text: text('Text', 500),
  bullets: list('Point', 0, 6, obj('Point', { icon: text('Icon', 8), text: text('Text', 160, true), href: link('Link address') })),
  form_title: text('Form heading', 80), form_intro: text('Form introduction', 300), form_subject: text('Email subject line', 120),
  select_label: text('Dropdown label', 80), select_placeholder: text('Dropdown placeholder', 80), options: list('Dropdown option', 1, 15, text('Option', 80, true)),
  brief_placeholder: text('Brief placeholder', 160), submit_label: text('Button text', 40),
  success_message: text('Success message', 200), error_message: text('Error message', 200), footnote: text('Small print', 120),
});

export const CATALOG_SPEC: Record<'solution_card' | 'solution_page' | 'industry_card' | 'industry_detail' | 'page_solutions' | 'page_industries', SpecNode> = {
  solution_card: obj('Card', {
    icon: text('Icon', 8), title: text('Title', 120, true), summary: text('Summary', 300, true), image: asset('Image', true), image_alt: text('Image description', 120), badge: text('Badge', 30),
  }),
  solution_page: obj('Page', {
    meta: obj('Search appearance', { title: text('Page title', 120, true), description: text('Description', 320), og_title: text('Social title', 120), og_description: text('Social description', 320) }),
    head: obj('Top of page', { label: sectionLabel, title: rich('Title', 200, true), intro: text('Introduction', 600) }),
    back_label: text('Back button text', 40, true),
    types: obj('Types section', {
      label: sectionLabel, heading: rich('Heading', 200), intro: text('Introduction', 500),
      items: list('Type', 1, 12, obj('Type', {
        reverse: bool('Image on the right'), title: text('Title', 120, true), image: asset('Image', true), image_alt: text('Image description', 120),
        description: text('Description', 1200, true), use_cases: rich('Use cases', 1000),
      })),
    }),
    quality: obj('Quality section', quality()),
    cta: formCta(),
  }),
  industry_card: obj('Card', {
    icon: text('Icon', 8), title: text('Title', 120, true), summary: text('Summary', 500, true), image: asset('Image', true), image_alt: text('Image description', 120),
    tags: list('Tag', 0, 3, text('Tag', 30, true)), features: list('Feature', 0, 8, text('Feature', 200, true)), link: link('Link address'),
    dark: bool('Dark featured style'), cta_label: text('Button text', 40), show_email: bool('Show the email line'),
  }),
  industry_detail: obj('Detail page', {
    title: text('Title', 120, true), intro: text('Introduction', 800, true), image: asset('Image', true), accent: color('Accent color', true), accent_soft: color('Soft accent color', true),
    bullets: list('Bullet', 0, 8, text('Bullet', 200, true)), chips: list('Chip', 0, 8, text('Chip', 40, true)),
    impact_title: text('Impact heading', 160), impact_text: text('Impact text', 600),
    pillars: list('Pillar', 0, 6, obj('Pillar', { heading: text('Heading', 80, true), text: text('Text', 400, true) })),
  }),
  page_solutions: obj('Solutions page', {
    head: obj('Top of page', { label: sectionLabel, title: rich('Title', 200, true), intro: text('Introduction', 600) }),
    list: obj('Solutions list', { label: sectionLabel, heading: rich('Heading', 200), intro: text('Introduction', 400), card_link_label: text('Card link text', 40) }),
    quality: obj('Comparison', quality()),
    cta: formCta(),
  }),
  page_industries: obj('Industries page', {
    head: obj('Top of page', { label: sectionLabel, title: rich('Title', 200, true), intro: text('Introduction', 600) }),
    stats: list('Number', 0, 6, obj('Number', { value: text('Figure', 12, true), label: text('Caption', 60, true), sub: text('Detail line', 80) })),
    cards: obj('Industry cards', { quote_label: text('Quote button text', 40), more_label: text('Details button text', 40), email_prefix: text('Email line text', 40), email: text('Email address', 120) }),
    difference: obj('Comparison', { label: sectionLabel, title: rich('Heading', 200), intro: text('Introduction', 500), bad: compareSide('The weaker option'), good: compareSide('Your standard') }),
    process: obj('How it works', { label: sectionLabel, title: rich('Heading', 200), steps: list('Step', 1, 8, obj('Step', { title: text('Title', 80, true), body: text('Description', 300) })) }),
    cta: formCta(),
    detail: obj('Industry detail pages (shared text)', {
      back_label: text('Back link text', 60), eyebrow: text('Small label', 40), pillars_heading: text('Pillars heading', 80), why_title: text('Closing box heading', 80), why_text: text('Closing box text', 400),
    }),
  }),
};

export type CatalogKind = keyof typeof CATALOG_SPEC;
export const PAGE_DOC_KEYS = ['page_solutions', 'page_industries'] as const;
export type PageDocKey = (typeof PAGE_DOC_KEYS)[number];
export const PAGE_DOC_LABEL: Record<PageDocKey, string> = { page_solutions: 'Solutions page', page_industries: 'Industries page' };
export const draftDocKey = (k: PageDocKey) => `${k}_draft`;

export const validateCatalog = (kind: CatalogKind, v: unknown) => validateWithSpec(CATALOG_SPEC[kind], v);
/** A template solution needs full page content; a bespoke (code) page must have none. */
export function validateSolution(kind: 'template' | 'custom', slug: string, card: unknown, page: unknown): string | null {
  if (kind === 'template' && (RESERVED_SLUGS as readonly string[]).includes(slug)) return `"${slug}" is already used by another page. Choose a different web address.`;
  return validateCatalog('solution_card', card) ?? (kind === 'template' ? validateCatalog('solution_page', page) : null);
}
