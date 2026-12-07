import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULTS, SETTING_KEYS, announcementActive, draftKey, formatCopyright, isSafeAssetUrl, isSafeUrl, linkKind, parseSetting, validateSetting, visibleLinks,
  type AnnouncementSettings, type SettingKey,
} from './site-config';
import { revalidationTargets } from './revalidation';

test('the built-in defaults are themselves valid (so the fallback can never be rejected)', () => {
  for (const k of SETTING_KEYS) assert.equal(validateSetting(k, DEFAULTS[k]), null, k);
});

test('links: safe forms accepted, script and tricky forms refused', () => {
  for (const ok of ['/a', '/solutions#rlhf', '#faq', 'https://a.com/x?y=1', 'mailto:a@b.co', 'tel:+254700000000']) assert.equal(isSafeUrl(ok), true, ok);
  for (const bad of ['javascript:alert(1)', 'JaVaScRiPt:1', 'data:text/html,x', '//evil.com', 'http://a.com', '/a b', '/a\\b', '', 'ftp://x', '#a b', '/' + 'a'.repeat(500), 5, null])
    assert.equal(isSafeUrl(bad), false, String(bad));
  assert.equal(isSafeAssetUrl('/assets/logo.jpg'), true);
  assert.equal(isSafeAssetUrl('https://cdn.x.com/l.png'), true);
  assert.equal(isSafeAssetUrl('mailto:a@b.co'), false);
  assert.equal(isSafeAssetUrl('#x'), false);
});

test('linkKind decides how a link renders', () => {
  assert.equal(linkKind('/a'), 'internal'); assert.equal(linkKind('#faq'), 'hash');
  assert.equal(linkKind('https://a.com'), 'external'); assert.equal(linkKind('mailto:a@b.co'), 'other');
});

test('invalid stored values fall back to the default for that section only', () => {
  const evil = { links: [{ label: 'x', href: 'javascript:alert(1)' }], cta: { label: 'x', href: '/c' }, drawer_cta_label: 'x' };
  assert.deepEqual(parseSetting('navigation', evil), DEFAULTS.navigation);
  assert.deepEqual(parseSetting('footer', undefined), DEFAULTS.footer);
  assert.deepEqual(parseSetting('site', 'garbage'), DEFAULTS.site);
  const good = { ...DEFAULTS.site, name: 'Acme' };
  assert.equal(parseSetting('site', good).name, 'Acme');
});

test('validation limits', () => {
  const nav = (n: number) => ({ links: Array.from({ length: n }, (_, i) => ({ label: 'l' + i, href: '/p' + i })), cta: { label: 'Go', href: '/c' }, drawer_cta_label: 'x' });
  assert.equal(validateSetting('navigation', nav(10)), null);
  assert.match(validateSetting('navigation', nav(11)) ?? '', /at most 10/);
  const cols = (n: number) => ({ ...DEFAULTS.footer, columns: Array.from({ length: n }, (_, i) => ({ title: 'c' + i, links: [] })) });
  assert.equal(validateSetting('footer', cols(3)), null);
  assert.match(validateSetting('footer', cols(4)) ?? '', /At most 3/);
  assert.match(validateSetting('site', { ...DEFAULTS.site, socials: [{ platform: 'x', url: 'https://x.com/a' }, { platform: 'x', url: 'https://x.com/b' }] }) ?? '', /only be added once/);
  assert.match(validateSetting('site', { ...DEFAULTS.site, contact_email: 'nope' }) ?? '', /valid contact email/);
  assert.match(validateSetting('announcement', { ...DEFAULTS.announcement, enabled: true }) ?? '', /Banner text is required/);
});

const ann = (o: Partial<AnnouncementSettings>): AnnouncementSettings => ({ ...DEFAULTS.announcement, enabled: true, text: 'Hi', ...o });
test('announcement shows only when on, non-empty and inside its dates', () => {
  const now = Date.parse('2026-12-10T12:00:00Z');
  assert.equal(announcementActive(ann({}), now), true);
  assert.equal(announcementActive(ann({ enabled: false }), now), false);
  assert.equal(announcementActive(ann({ text: '  ' }), now), false);
  assert.equal(announcementActive(ann({ starts_at: '2026-12-11T00:00:00Z' }), now), false);
  assert.equal(announcementActive(ann({ ends_at: '2026-12-10T12:00:00Z' }), now), false);   // ends exactly now: hidden
  assert.equal(announcementActive(ann({ starts_at: '2026-12-01T00:00:00Z', ends_at: '2026-12-31T00:00:00Z' }), now), true);
});

test('helpers', () => {
  assert.equal(formatCopyright('© {year} Diraflow AI', 2027), '© 2027 Diraflow AI');
  assert.equal(formatCopyright('no token', 2027), 'no token');
  assert.deepEqual(visibleLinks([{ label: 'a', href: '/a' }, { label: 'b', href: '/b', visible: false }]).map(l => l.label), ['a']);
  assert.equal(draftKey('site' as SettingKey), 'site_draft');
});

test('publishing settings refreshes the whole site', () => {
  assert.deepEqual(revalidationTargets('cms_settings', null), { paths: [], tags: ['cms:settings'], layouts: ['/'] });
});
