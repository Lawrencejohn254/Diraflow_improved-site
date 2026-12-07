import { anonReader, getCmsReader } from './public';
import {
  DEFAULTS, SETTING_KEYS, announcementActive, draftKey, parseSetting, visibleLinks,
  type AnnouncementSettings, type FooterSettings, type NavigationSettings, type SettingKey, type SiteSettings,
} from './site-config';

export type SiteConfig = {
  site: SiteSettings;
  navigation: NavigationSettings;
  footer: FooterSettings;
  /** Only set when the banner is switched on and inside its dates. */
  announcement: AnnouncementSettings | null;
  preview: boolean;
};

const fallback = (preview = false): SiteConfig => ({
  site: DEFAULTS.site, navigation: DEFAULTS.navigation, footer: DEFAULTS.footer, announcement: null, preview,
});

/**
 * Brand, navigation, footer and banner for every public page.
 * Safe by design: a value that is missing, invalid or unreadable falls back to the built-in default for that
 * section, so the site header and footer can never disappear or break because of a settings problem.
 * In preview mode an administrator also sees their unpublished drafts.
 */
export async function getSiteConfig(): Promise<SiteConfig> {
  try {
    const reader = await getCmsReader(['cms:settings']);
    let { sb } = reader;
    let preview = reader.preview;
    const keysFor = (p: boolean) => SETTING_KEYS.flatMap(k => (p ? [k, draftKey(k)] : [k]));

    let res = await sb.from('cms_settings').select('key,value').in('key', keysFor(preview));
    if (res.error && preview) {   // preview token expired: show what visitors see
      sb = anonReader(['cms:settings']); preview = false;
      res = await sb.from('cms_settings').select('key,value').in('key', keysFor(false));
    }
    if (res.error) throw res.error;

    const byKey = new Map((res.data ?? []).map(r => [r.key as string, r.value as unknown]));
    const pick = (k: SettingKey) => (preview && byKey.has(draftKey(k)) ? byKey.get(draftKey(k)) : byKey.get(k));

    const navigation = parseSetting('navigation', pick('navigation'));
    const footer = parseSetting('footer', pick('footer'));
    const announcement = parseSetting('announcement', pick('announcement'));
    return {
      site: parseSetting('site', pick('site')),
      navigation: { ...navigation, links: visibleLinks(navigation.links) },
      footer: {
        ...footer,
        columns: footer.columns.map(c => ({ ...c, links: visibleLinks(c.links) })),
        legal_links: visibleLinks(footer.legal_links),
      },
      announcement: announcementActive(announcement) ? announcement : null,
      preview,
    };
  } catch (e) {
    console.error('[cms] site settings unavailable, using built-in defaults:', e);
    return fallback();
  }
}
