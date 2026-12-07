import test from 'node:test';
import assert from 'node:assert/strict';
import { HOMEPAGE_DEFAULT_ORDER, HOMEPAGE_KEYS, HOMEPAGE_SPEC, validateHomepageContent, type HomepageKey } from './homepage-spec';
import { HOMEPAGE_DEFAULTS } from './homepage-defaults';
import { revalidationTargets } from './revalidation';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mut = <K extends HomepageKey>(k: K, fn: (c: any) => void) => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const c: any = clone(HOMEPAGE_DEFAULTS[k]); fn(c); return validateHomepageContent(k, c);
};

test('today\'s homepage content passes its own rules, for every section', () => {
  for (const k of HOMEPAGE_KEYS) assert.equal(validateHomepageContent(k, HOMEPAGE_DEFAULTS[k]), null, k);
});

test('nine sections, unique default order, and the rules can be stored as plain JSON', () => {
  assert.equal(HOMEPAGE_KEYS.length, 9);
  assert.equal(new Set(Object.values(HOMEPAGE_DEFAULT_ORDER)).size, 9);
  assert.deepEqual(JSON.parse(JSON.stringify(HOMEPAGE_SPEC)), HOMEPAGE_SPEC);
});

test('required text, with the error naming the item', () => {
  assert.match(mut('hero', c => { c.headline_start = '  '; }) ?? '', /Headline is required/);
  assert.match(mut('what_we_do', c => { c.tiles[1].caption = ''; }) ?? '', /Tile 2: Caption is required/);
  assert.match(mut('faq', c => { c.items[3].a = ''; }) ?? '', /Question 4: Answer is required/);
  assert.match(mut('vision_mission', c => { c.vision.heading = ''; }) ?? '', /Vision: Heading is required/);
});

test('list sizes', () => {
  assert.match(mut('what_we_do', c => { c.tiles = c.tiles.slice(0, 1); }) ?? '', /add at least 2/);
  assert.match(mut('what_we_do', c => { c.tiles.push(c.tiles[0]); }) ?? '', /at most 4/);
  assert.match(mut('faq', c => { c.items = []; }) ?? '', /add at least 1/);
  assert.equal(mut('hero', c => { c.ticker = []; c.stats = []; c.video_sources = []; }), null);   // optional lists may be empty
  assert.match(mut('case_studies', c => { c.items.push(c.items[0]); }) ?? '', /at most 3/);
});

test('links and media addresses cannot be scripts or insecure', () => {
  assert.match(mut('hero', c => { c.primary_cta.href = 'javascript:alert(1)'; }) ?? '', /must start with/);
  assert.match(mut('hero', c => { c.video_sources[0] = 'http://insecure.example/v.mp4'; }) ?? '', /path starting with \/ or an https/);
  assert.match(mut('process', c => { c.image = 'data:image/png;base64,AAAA'; }) ?? '', /path starting with \/ or an https/);
  assert.match(mut('contact', c => { c.cards[0].link_href = '//evil.com'; }) ?? '', /must start with/);
  assert.equal(mut('contact', c => { c.cards[0].link_href = 'tel:+254700000000'; }), null);
  assert.equal(mut('process', c => { c.image = '/assets/process.jpg'; }), null);
});

test('buttons: text needs a destination; no text hides the button', () => {
  assert.match(mut('hero', c => { c.primary_cta.href = ''; }) ?? '', /Main button needs a destination/);
  assert.equal(mut('hero', c => { c.secondary_cta = { text: '', href: '' }; }), null);
});

test('numbers and lengths', () => {
  assert.match(mut('hero', c => { c.stats[0].target = -1; }) ?? '', /between 0 and 1000000/);
  assert.match(mut('hero', c => { c.stats[3].decimals = 3; }) ?? '', /between 0 and 2/);
  assert.match(mut('hero', c => { c.stats[0].decimals = 0.5; }) ?? '', /whole number/);
  assert.match(mut('hero', c => { c.stats[0].target = '5'; }) ?? '', /must be a number/);
  assert.match(mut('stats', c => { c.items[0].value = '1234567890123'; }) ?? '', /12 characters or fewer/);
  assert.match(mut('hero', c => { c.ticker[0] = 'x'.repeat(41); }) ?? '', /40 characters or fewer/);
});

test('headings need at least one part', () => {
  assert.match(mut('faq', c => { c.title = { before: '', em: ' ', after: '' }; }) ?? '', /Heading is required/);
  assert.equal(mut('faq', c => { c.title = { before: '', em: 'Only italic', after: '' }; }), null);
});

test('whole-section shape', () => {
  assert.match(validateHomepageContent('hero', null) ?? '', /not valid/);
  assert.match(validateHomepageContent('hero', []) ?? '', /not valid/);
  assert.match(validateHomepageContent('faq', { label: 'x' }) ?? '', /Heading is required/);
});

test('publishing the homepage refreshes the home route', () => {
  assert.deepEqual(revalidationTargets('cms_homepage', null), { paths: ['/'], tags: ['cms:homepage'] });
});
