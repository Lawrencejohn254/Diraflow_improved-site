import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Rich from '../../components/Rich';
import { RESERVED_SLUGS, validateCatalog, validateSolution, type CatalogKind } from './catalog-spec';
import { INDUSTRIES_DEFAULT, PAGE_INDUSTRIES_DEFAULT, PAGE_SOLUTIONS_DEFAULT, SOLUTIONS_DEFAULT } from './catalog-defaults';
import { isRichText, isSafeColor, isSafeMedia } from './homepage-spec';
import { revalidationTargets } from './revalidation';

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const audio = SOLUTIONS_DEFAULT.find(s => s.slug === 'audio-annotation')!;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mutPage = (fn: (p: any) => void) => { const p = clone(audio.page); fn(p); return validateSolution('template', 'audio-annotation', audio.card, p); };
const html = (text: string) => renderToStaticMarkup(createElement(Rich, { text }));

test("today's Solutions and Industries content passes its own rules", () => {
  for (const s of SOLUTIONS_DEFAULT) assert.equal(validateSolution(s.kind, s.slug, s.card, s.page), null, s.slug);
  for (const i of INDUSTRIES_DEFAULT) assert.equal(validateCatalog('industry_card', i.card) ?? validateCatalog('industry_detail', i.detail), null, i.slug);
  assert.equal(validateCatalog('page_solutions', PAGE_SOLUTIONS_DEFAULT), null);
  assert.equal(validateCatalog('page_industries', PAGE_INDUSTRIES_DEFAULT), null);
});

test('shape of today\'s catalog: 4 template solutions + 2 code pages; 10 industries, media is the dark featured card', () => {
  assert.deepEqual(SOLUTIONS_DEFAULT.filter(s => s.kind === 'template').map(s => s.slug).sort(), ['3d-lidar', 'audio-annotation', 'nlp-annotation', 'video-annotation']);
  assert.deepEqual(SOLUTIONS_DEFAULT.filter(s => s.kind === 'custom').map(s => s.slug).sort(), ['data-classification', 'image-annotation']);
  assert.equal(INDUSTRIES_DEFAULT.length, 10);
  assert.deepEqual(INDUSTRIES_DEFAULT.filter(i => i.card.dark).map(i => i.slug), ['media']);
  assert.equal(INDUSTRIES_DEFAULT.find(i => i.slug === 'healthcare')!.card.link, '/healthcare-life-sciences');
});

test('a new solution page cannot take the name of an existing page', () => {
  for (const r of ['blog', 'careers', 'solutions', 'industries', 'admin', 'api', 'p', 'contact', 'industry-detail']) {
    assert.ok((RESERVED_SLUGS as readonly string[]).includes(r), r);
    assert.match(validateSolution('template', r, audio.card, audio.page) ?? '', /already used by another page/);
  }
  assert.equal(validateSolution('template', 'speech-data', audio.card, audio.page), null);
  assert.equal(validateSolution('custom', 'image-annotation', SOLUTIONS_DEFAULT[0].card, {}), null);   // code pages may keep their reserved names
});

test('code-built solutions carry only a card', () => {
  assert.match(validateSolution('template', 'x-y', audio.card, {}) ?? '', /./);   // a template solution needs its page
});

test('limited formatting: only em, strong and br', () => {
  for (const ok of ['Plain & simple', 'A <em>b</em> c', '<strong>x</strong><br/>y<br>z<br />w', '<EM>x</EM>', '<em>unclosed']) assert.equal(isRichText(ok), true, ok);
  for (const bad of ['<script>alert(1)</script>', '<em onclick="x">y</em>', 'a < b', 'a > b', '<img src=x>', '<a href="x">y</a>']) assert.equal(isRichText(bad), false, bad);
  assert.match(mutPage(p => { p.head.title = '<script>alert(1)</script>'; }) ?? '', /can only use <em>, <strong> and <br> formatting/);
  assert.equal(mutPage(p => { p.head.title = 'Speech <em>data</em><br/>for AI'; }), null);
});

test('the renderer turns allowed tags into elements and shows everything else as plain text', () => {
  assert.equal(html('3D & LiDAR <em>Annotation</em>'), '3D &amp; LiDAR <em>Annotation</em>');
  assert.equal(html('a<br>b<br />c'), 'a<br/>b<br/>c');
  assert.equal(html('<strong><em>x</em></strong>'), '<strong><em>x</em></strong>');
  assert.equal(html('<em>open'), '<em>open</em>');                // unbalanced: repaired
  assert.equal(html('stray</strong>text'), 'straytext');           // stray closer ignored
  const evil = html('<script>alert(1)</script><em onclick="x">y</em><img src=x onerror=1>');
  // Hostile text must come out escaped: no real element of any kind (not even <em>, as the attribute made it an unknown tag).
  assert.deepEqual([...evil.matchAll(/<\/?([a-z][a-z0-9]*)/gi)].map(m => m[1]), []);
  assert.ok(evil.includes('&lt;script&gt;'));
});

test('colors: #hex or rgb/rgba only', () => {
  for (const ok of ['#c8922a', '#C8922A', 'rgba(200,146,42,0.16)', 'rgb(0,0,0)', 'rgba(255, 255, 255, .5)']) assert.equal(isSafeColor(ok), true, ok);
  for (const bad of ['red', '#12345', '#c8922a00', 'rgba(256,0,0,1)', 'rgba(1,2,3,1.5)', 'url(javascript:1)', '#c8922a;background:red', '']) assert.equal(isSafeColor(bad), false, bad);
  const i = INDUSTRIES_DEFAULT[0];
  assert.match(validateCatalog('industry_detail', { ...clone(i.detail), accent: 'red;background:url(x)' }) ?? '', /must be a color/);
});

test('image paths: spaces allowed (existing folders have them); scripts and tricks are not', () => {
  for (const ok of ['/audio annotation/a b.png', '/ok.png', 'https://x.com/a b.png']) assert.equal(isSafeMedia(ok), true, ok);
  for (const bad of ['//evil.com/x.png', 'javascript:alert(1)', 'data:image/png;base64,AA', 'http://x.com/a.png', '/a\\b.png', '/a\nb.png', '']) assert.equal(isSafeMedia(bad), false, bad);
});

test('card and detail limits', () => {
  const card = clone(INDUSTRIES_DEFAULT[0].card);
  assert.match(validateCatalog('industry_card', { ...card, tags: ['a', 'b', 'c', 'd'] }) ?? '', /at most 3/);
  assert.match(validateCatalog('industry_card', { ...card, link: 'javascript:alert(1)' }) ?? '', /must start with/);
  assert.equal(validateCatalog('industry_card', { ...card, link: '/healthcare-life-sciences' }), null);
  assert.match(validateCatalog('solution_card' as CatalogKind, { ...audio.card, image: 'http://insecure/x.png' }) ?? '', /https/);
});

test('publishing refreshes the right pages', () => {
  assert.deepEqual(revalidationTargets('cms_solutions', 'audio-annotation'), { paths: ['/solutions', '/audio-annotation'], tags: ['cms:solutions'] });
  assert.deepEqual(revalidationTargets('cms_solutions', null), { paths: ['/solutions'], tags: ['cms:solutions'] });
  assert.deepEqual(revalidationTargets('cms_industries', null), { paths: ['/industries', '/industry-detail'], tags: ['cms:industries'] });
});
