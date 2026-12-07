import { anonReader, getCmsReader } from './public';
import { HOMEPAGE_DEFAULT_ORDER, HOMEPAGE_KEYS, HOMEPAGE_SPEC, fillSpec, validateHomepageContent, type HomepageContentMap, type HomepageKey } from './homepage-spec';
import { HOMEPAGE_DEFAULTS } from './homepage-defaults';

export type HomeSection = { [K in HomepageKey]: { key: K; content: HomepageContentMap[K] } }[HomepageKey];

const isKey = (k: unknown): k is HomepageKey => typeof k === 'string' && (HOMEPAGE_KEYS as readonly string[]).includes(k);

const defaultSections = (): HomeSection[] =>
  [...HOMEPAGE_KEYS].sort((a, b) => HOMEPAGE_DEFAULT_ORDER[a] - HOMEPAGE_DEFAULT_ORDER[b])
    .map(key => ({ key, content: HOMEPAGE_DEFAULTS[key] }) as HomeSection);

/**
 * The homepage sections in display order.
 *  - Visitors get sections that are published and switched on (the database enforces this).
 *  - An administrator in preview mode also gets their unpublished drafts, and sections that are switched on but not yet published.
 *  - A section whose stored content is invalid falls back to its built-in content; if nothing can be read, or there are
 *    no rows at all, the whole built-in homepage is shown. The homepage can never come up empty.
 */
export async function getHomepage(): Promise<{ sections: HomeSection[]; preview: boolean }> {
  try {
    const reader = await getCmsReader(['cms:homepage']);
    let { sb } = reader; let preview = reader.preview;
    const load = async () => {
      const sections = await sb.from('cms_homepage_sections').select('section_key,display_order,is_visible,status,content');
      const drafts = preview ? await sb.from('cms_homepage_drafts').select('section_key,content') : { data: [], error: null };
      return { sections, drafts };
    };
    let { sections, drafts } = await load();
    if ((sections.error || drafts.error) && preview) {   // preview token expired: show what visitors see
      sb = anonReader(['cms:homepage']); preview = false;
      ({ sections, drafts } = await load());
    }
    if (sections.error || drafts.error) throw sections.error ?? drafts.error;
    const rows = sections.data ?? [];
    if (rows.length === 0) return { sections: defaultSections(), preview };

    const draftByKey = new Map((drafts.data ?? []).map(d => [d.section_key as string, d.content as unknown]));
    const shown = rows
      .filter(r => isKey(r.section_key) && r.is_visible && (preview || r.status === 'published'))
      .sort((a, b) => (a.display_order as number) - (b.display_order as number));
    const out = shown.map(r => {
      const key = r.section_key as HomepageKey;
      const stored = preview && draftByKey.has(key) ? draftByKey.get(key) : r.content;
      // Validated, then every field filled in, so a section saved before a newer field existed still renders safely.
      const content = fillSpec(HOMEPAGE_SPEC[key], validateHomepageContent(key, stored) === null ? stored : HOMEPAGE_DEFAULTS[key]);
      return { key, content } as HomeSection;
    });
    return { sections: out, preview };
  } catch (e) {
    console.error('[cms] homepage unavailable, using built-in content:', e);
    return { sections: defaultSections(), preview: false };
  }
}
