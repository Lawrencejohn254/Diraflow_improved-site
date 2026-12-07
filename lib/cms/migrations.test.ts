import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CATALOG_SPEC } from './catalog-spec';
import { INDUSTRIES_DEFAULT, PAGE_INDUSTRIES_DEFAULT, PAGE_SOLUTIONS_DEFAULT, SOLUTIONS_DEFAULT } from './catalog-defaults';
import { HOMEPAGE_DEFAULTS } from './homepage-defaults';
import { HOMEPAGE_KEYS, HOMEPAGE_SPEC } from './homepage-spec';
import { DEFAULTS as SITE_DEFAULTS, SETTING_KEYS } from './site-config';

// Guards against shipping a database migration that is out of step with the website code: each migration must embed the
// CURRENT rules and the CURRENT starting content. (A migration that predates a code change once seeded stale content.)
// Skipped for any migration file that is not in the project (for example when only part of the CMS is installed).
const dir = join(process.cwd(), 'supabase', 'migrations');
const sql = (name: string) => { const p = join(dir, name); return existsSync(p) ? readFileSync(p, 'utf8') : null; };
/** The same escaping the generators use when they write JSON into a SQL string literal. */
const lit = (v: unknown) => JSON.stringify(v).replace(/'/g, "''");

test('Phase 4 migration (site settings) seeds the current defaults', t => {
  const s = sql('20261201150000_cms_site_settings.sql'); if (!s) return t.skip('migration file not present');
  for (const k of SETTING_KEYS) assert.ok(s.includes(lit(SITE_DEFAULTS[k])), `seed for ${k} is stale`);
});

test('Phase 5 migration (homepage) embeds the current rules and content', t => {
  const s = sql('20261201180000_cms_homepage.sql'); if (!s) return t.skip('migration file not present');
  for (const k of HOMEPAGE_KEYS) {
    assert.ok(s.includes(lit(HOMEPAGE_SPEC[k])), `rules for ${k} are stale`);
    assert.ok(s.includes(lit(HOMEPAGE_DEFAULTS[k])), `seed for ${k} is stale`);
  }
});

test('Phase 6 migration (catalog) embeds the current rules and content', t => {
  const s = sql('20261201210000_cms_catalog.sql'); if (!s) return t.skip('migration file not present');
  for (const k of Object.keys(CATALOG_SPEC) as (keyof typeof CATALOG_SPEC)[]) assert.ok(s.includes(lit(CATALOG_SPEC[k])), `rules for ${k} are stale`);
  for (const x of SOLUTIONS_DEFAULT) { assert.ok(s.includes(lit(x.card)), `seed card for solution ${x.slug} is stale`); assert.ok(s.includes(lit(x.page)), `seed page for solution ${x.slug} is stale`); }
  for (const x of INDUSTRIES_DEFAULT) { assert.ok(s.includes(lit(x.card)), `seed card for industry ${x.slug} is stale`); assert.ok(s.includes(lit(x.detail)), `seed detail for industry ${x.slug} is stale`); }
  assert.ok(s.includes(lit(PAGE_SOLUTIONS_DEFAULT)), 'Solutions page text seed is stale');
  assert.ok(s.includes(lit(PAGE_INDUSTRIES_DEFAULT)), 'Industries page text seed is stale');
});

test('Phase 6 repair script carries the current rules and cards', t => {
  const s = sql('20261201213000_cms_catalog_repair.sql'); if (!s) return t.skip('migration file not present');
  for (const k of Object.keys(CATALOG_SPEC) as (keyof typeof CATALOG_SPEC)[]) assert.ok(s.includes(lit(CATALOG_SPEC[k])), `rules for ${k} are stale`);
  for (const x of INDUSTRIES_DEFAULT) assert.ok(s.includes(lit(x.card)), `industry card ${x.slug} is stale`);
});
