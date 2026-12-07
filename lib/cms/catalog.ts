import type { SupabaseClient } from '@supabase/supabase-js';
import { anonReader, getCmsReader } from './public';
import { fillSpec } from './homepage-spec';
import {
  CATALOG_SPEC, PAGE_DOC_KEYS, draftDocKey, validateCatalog, type CatalogKind,
  type IndustriesPageDoc, type IndustryCard, type IndustryDetail, type PageDocKey, type SolutionCard, type SolutionPageContent, type SolutionsPageDoc,
} from './catalog-spec';
import { INDUSTRIES_DEFAULT, PAGE_INDUSTRIES_DEFAULT, PAGE_SOLUTIONS_DEFAULT, SOLUTIONS_DEFAULT } from './catalog-defaults';
import { isLive } from './types';

// Readers for the Solutions and Industries pages. Same safety design as the homepage: if the database cannot be read
// (or the migration has not been run), the built-in content is used, so these pages never come up empty or broken.
// An empty result with no error is respected (for example, everything was unpublished on purpose).

/** Validated content with every field filled in (see fillSpec), so older stored content never breaks a page. */
const fill = <T,>(kind: CatalogKind, v: unknown) => fillSpec<T>(CATALOG_SPEC[kind], v);

const TAG_SOL = 'cms:solutions';
const TAG_IND = 'cms:industries';

type Res<T> = { data: T[] | null; error: unknown };

/** Runs a query as the visitor, or as the signed-in admin in preview mode (falling back to the visitor if the preview token expired). */
async function read<T>(tags: string[], run: (sb: SupabaseClient, preview: boolean) => PromiseLike<Res<T>>): Promise<{ rows: T[] | null; preview: boolean }> {
  const reader = await getCmsReader(tags);
  let res = await run(reader.sb, reader.preview);
  let preview = reader.preview;
  if (res.error && preview) { preview = false; res = await run(anonReader(tags), false); }
  if (res.error) { console.error('[cms] catalog unavailable, using built-in content:', res.error); return { rows: null, preview }; }
  return { rows: res.data ?? [], preview };
}

async function getDoc<K extends PageDocKey>(key: K, tag: string, fallback: K extends 'page_solutions' ? SolutionsPageDoc : IndustriesPageDoc) {
  const { rows, preview } = await read<{ key: string; value: unknown }>([tag],
    (sb, p) => sb.from('cms_settings').select('key,value').in('key', p ? [key, draftDocKey(key)] : [key]));
  if (!rows) return { doc: fallback, preview };
  const byKey = new Map(rows.map(r => [r.key, r.value]));
  const stored = preview && byKey.has(draftDocKey(key)) ? byKey.get(draftDocKey(key)) : byKey.get(key);
  return { doc: fill<typeof fallback>(key, stored !== undefined && validateCatalog(key, stored) === null ? stored : fallback), preview };
}

// ---- Solutions --------------------------------------------------------------------------------------------------------
export type SolutionCardView = { slug: string; kind: 'template' | 'custom'; card: SolutionCard };
// Each query selects only the columns it needs, so everything except the identity and live state is optional.
type SolRow = { slug: string; kind: 'template' | 'custom'; card?: unknown; page?: unknown; display_order?: number; status: Parameters<typeof isLive>[0]; scheduled_at: string | null };

export async function getSolutionsIndex(): Promise<{ cards: SolutionCardView[]; doc: SolutionsPageDoc; preview: boolean }> {
  const [{ rows, preview }, { doc }] = await Promise.all([
    read<SolRow>([TAG_SOL], sb => sb.from('cms_solutions').select('slug,kind,card,display_order,status,scheduled_at').order('display_order')),
    getDoc('page_solutions', TAG_SOL, PAGE_SOLUTIONS_DEFAULT),
  ]);
  const defaults = SOLUTIONS_DEFAULT.map(s => ({ slug: s.slug, kind: s.kind, card: s.card }));
  if (!rows) return { cards: defaults, doc, preview };
  const cards = rows
    .filter(r => (preview ? r.status !== 'archived' : isLive(r.status, r.scheduled_at)))
    .flatMap(r => {
      const ok = validateCatalog('solution_card', r.card) === null;
      const card = ok ? r.card : SOLUTIONS_DEFAULT.find(d => d.slug === r.slug)?.card;
      return card ? [{ slug: r.slug, kind: r.kind, card: fill<SolutionCard>('solution_card', card) }] : [];
    });
  return { cards, doc, preview };
}

/** The full page for a template solution, or null when it does not exist (or is not live). */
export async function getSolutionPage(slug: string): Promise<{ page: SolutionPageContent; preview: boolean } | null> {
  const fallback = SOLUTIONS_DEFAULT.find(s => s.slug === slug && s.kind === 'template');
  const { rows, preview } = await read<SolRow>([TAG_SOL], sb => sb.from('cms_solutions').select('slug,kind,page,status,scheduled_at').eq('slug', slug));
  if (!rows) return fallback ? { page: fill<SolutionPageContent>('solution_page', fallback.page), preview } : null;
  const r = rows[0];
  if (!r || r.kind !== 'template') return null;
  if (!preview && !isLive(r.status, r.scheduled_at)) return null;
  const ok = validateCatalog('solution_page', r.page) === null;
  const page = ok ? r.page : fallback?.page;
  return page ? { page: fill<SolutionPageContent>('solution_page', page), preview } : null;
}

/** Slugs to pre-build. Uses the visitor view (works at build time, outside a request). New pages render on demand regardless. */
export async function listSolutionSlugs(): Promise<string[]> {
  const res = await anonReader([TAG_SOL]).from('cms_solutions').select('slug,kind,status,scheduled_at');
  if (res.error || !res.data) return SOLUTIONS_DEFAULT.filter(s => s.kind === 'template').map(s => s.slug);
  return (res.data as Pick<SolRow, 'slug' | 'kind' | 'status' | 'scheduled_at'>[]).filter(r => r.kind === 'template' && isLive(r.status, r.scheduled_at)).map(r => r.slug);
}

// ---- Industries -------------------------------------------------------------------------------------------------------
export type IndustryCardView = { slug: string; card: IndustryCard };
type IndRow = { slug: string; show_card?: boolean; card?: unknown; detail?: unknown; display_order?: number; status: Parameters<typeof isLive>[0]; scheduled_at: string | null };

export async function getIndustriesIndex(): Promise<{ cards: IndustryCardView[]; doc: IndustriesPageDoc; preview: boolean }> {
  const [{ rows, preview }, { doc }] = await Promise.all([
    read<IndRow>([TAG_IND], sb => sb.from('cms_industries').select('slug,show_card,card,display_order,status,scheduled_at').order('display_order')),
    getDoc('page_industries', TAG_IND, PAGE_INDUSTRIES_DEFAULT),
  ]);
  const defaults = INDUSTRIES_DEFAULT.filter(i => i.show_card).map(i => ({ slug: i.slug, card: i.card }));
  if (!rows) return { cards: defaults, doc, preview };
  const cards = rows
    .filter(r => r.show_card && (preview ? r.status !== 'archived' : isLive(r.status, r.scheduled_at)))
    .flatMap(r => {
      const ok = validateCatalog('industry_card', r.card) === null;
      const card = ok ? r.card : INDUSTRIES_DEFAULT.find(d => d.slug === r.slug)?.card;
      return card ? [{ slug: r.slug, card: fill<IndustryCard>('industry_card', card) }] : [];
    });
  return { cards, doc, preview };
}

/** An industry's detail page. An unknown or missing slug shows the first industry (as the site always has). */
export async function getIndustry(slug: string | undefined): Promise<{ slug: string; detail: IndustryDetail; doc: IndustriesPageDoc; preview: boolean }> {
  const fallbackFor = (s: string | undefined) => INDUSTRIES_DEFAULT.find(i => i.slug === s) ?? INDUSTRIES_DEFAULT[0];
  const [{ rows, preview }, { doc }] = await Promise.all([
    read<IndRow>([TAG_IND], sb => sb.from('cms_industries').select('slug,detail,display_order,status,scheduled_at').order('display_order')),
    getDoc('page_industries', TAG_IND, PAGE_INDUSTRIES_DEFAULT),
  ]);
  if (!rows) { const f = fallbackFor(slug); return { slug: f.slug, detail: fill<IndustryDetail>('industry_detail', f.detail), doc, preview }; }
  const usable = rows.filter(r => (preview ? r.status !== 'archived' : isLive(r.status, r.scheduled_at)));
  const row = usable.find(r => r.slug === slug) ?? usable.find(r => r.slug === 'automotive') ?? usable[0];
  if (!row) { const f = fallbackFor(slug); return { slug: f.slug, detail: fill<IndustryDetail>('industry_detail', f.detail), doc, preview }; }
  const ok = validateCatalog('industry_detail', row.detail) === null;
  return { slug: row.slug, detail: fill<IndustryDetail>('industry_detail', ok ? row.detail : fallbackFor(row.slug).detail), doc, preview };
}

export { PAGE_DOC_KEYS };
