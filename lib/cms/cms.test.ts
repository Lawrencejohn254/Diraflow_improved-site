import test from 'node:test';
import assert from 'node:assert/strict';
import { isLive, slugify, SLUG_RE, pagePath, pageSeoKey } from './types.ts';
import { revalidationTargets } from './revalidation.ts';
import { safeInternalPath } from './auth.pure.ts';

test('isLive: only published, or scheduled once its time has passed', () => {
  const now = Date.parse('2026-12-01T10:00:00Z');
  assert.equal(isLive('published', null, now), true);
  assert.equal(isLive('draft', null, now), false);
  assert.equal(isLive('unpublished', null, now), false);
  assert.equal(isLive('archived', null, now), false);
  assert.equal(isLive('scheduled', '2026-12-01T09:59:00Z', now), true);
  assert.equal(isLive('scheduled', '2026-12-01T10:01:00Z', now), false);
  assert.equal(isLive('scheduled', null, now), false);
});

test('slugify produces addresses the database accepts', () => {
  for (const t of ['About Diraflow & Team!', '  Privacy   Policy ', 'Café — Données', '2026 Report']) {
    const s = slugify(t); assert.match(s, SLUG_RE, t);
  }
  assert.equal(slugify('About Diraflow & Team!'), 'about-diraflow-team');
  assert.equal(slugify('x'.repeat(200)).length, 80);
  assert.equal(slugify('!!!'), '');
});

test('page addresses', () => {
  assert.equal(pagePath('about'), '/p/about');
  assert.equal(pageSeoKey('about'), 'p/about');
});

test('revalidation targets: known table, bad slug ignored, unknown table refused', () => {
  assert.deepEqual(revalidationTargets('cms_pages', 'about'), { paths: ['/p/about', '/sitemap.xml'], tags: ['cms:pages', 'cms:page:about'] });
  assert.deepEqual(revalidationTargets('cms_pages', '../etc'), { paths: ['/sitemap.xml'], tags: ['cms:pages'] });
  assert.equal(revalidationTargets('team_members', 'x'), null);
  assert.equal(revalidationTargets('applications'), null);
});

test('safeInternalPath blocks open redirects', () => {
  assert.equal(safeInternalPath('/p/about'), '/p/about');
  for (const bad of ['//evil.com', 'https://evil.com', '/\\evil.com', 'javascript:alert(1)', '', 5, null, '/a\nb']) assert.equal(safeInternalPath(bad), null, String(bad));
});
