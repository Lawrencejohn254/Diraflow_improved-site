import test from 'node:test';
import assert from 'node:assert/strict';
import { HOMEPAGE_KEYS, HOMEPAGE_SPEC, fillSpec } from './homepage-spec';
import { HOMEPAGE_DEFAULTS } from './homepage-defaults';
import { CATALOG_SPEC } from './catalog-spec';
import { INDUSTRIES_DEFAULT, PAGE_INDUSTRIES_DEFAULT, PAGE_SOLUTIONS_DEFAULT, SOLUTIONS_DEFAULT } from './catalog-defaults';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));

test('filling content that is already complete changes nothing (so nothing a page shows can be lost)', () => {
  for (const k of HOMEPAGE_KEYS) assert.deepEqual(fillSpec(HOMEPAGE_SPEC[k], HOMEPAGE_DEFAULTS[k]), HOMEPAGE_DEFAULTS[k], k);
  for (const s of SOLUTIONS_DEFAULT) { assert.deepEqual(fillSpec(CATALOG_SPEC.solution_card, s.card), s.card, s.slug); if (s.kind === 'template') assert.deepEqual(fillSpec(CATALOG_SPEC.solution_page, s.page), s.page, s.slug); }
  for (const i of INDUSTRIES_DEFAULT) { assert.deepEqual(fillSpec(CATALOG_SPEC.industry_card, i.card), i.card, i.slug); assert.deepEqual(fillSpec(CATALOG_SPEC.industry_detail, i.detail), i.detail, i.slug); }
  assert.deepEqual(fillSpec(CATALOG_SPEC.page_solutions, PAGE_SOLUTIONS_DEFAULT), PAGE_SOLUTIONS_DEFAULT);
  assert.deepEqual(fillSpec(CATALOG_SPEC.page_industries, PAGE_INDUSTRIES_DEFAULT), PAGE_INDUSTRIES_DEFAULT);
});

test('content saved before a newer field existed is filled in, so forms and pages never meet undefined (the Industries page text crash)', () => {
  const stale = clone(PAGE_INDUSTRIES_DEFAULT) as unknown as { cards: Record<string, unknown> };
  delete stale.cards.email; delete stale.cards.email_prefix;
  const filled = fillSpec<typeof PAGE_INDUSTRIES_DEFAULT>(CATALOG_SPEC.page_industries, stale);
  assert.equal(filled.cards.email, ''); assert.equal(filled.cards.email_prefix, '');
  assert.equal(filled.cards.quote_label, PAGE_INDUSTRIES_DEFAULT.cards.quote_label);   // existing values are kept

  const card = fillSpec<{ tags: string[]; features: string[]; dark: boolean; cta_label: string; show_email: boolean; link: string }>(CATALOG_SPEC.industry_card, { title: 'X', summary: 'y', image: '/a.png' });
  assert.deepEqual([card.tags, card.features, card.dark, card.cta_label, card.show_email, card.link], [[], [], false, '', false, '']);
});

test('filling drops fields the rules do not know, and repairs wrong types', () => {
  const out = fillSpec<{ title: string; summary: string; tags: string[] }>(CATALOG_SPEC.industry_card, { title: 5, summary: null, tags: 'nope', rogue: 'x' });
  assert.equal(out.title, ''); assert.equal(out.summary, ''); assert.deepEqual(out.tags, []); assert.equal('rogue' in out, false);
});
