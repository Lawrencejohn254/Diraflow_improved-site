import test from 'node:test';
import assert from 'node:assert/strict';
import { deadlinePassed, jobAcceptsApplications, linesOf, questionsFromDrafts, validateLines, validateQuestionDrafts, draftsFromQuestions, type QuestionDraft } from './job-types';
import { revalidationTargets } from './revalidation';

const now = new Date('2026-12-10T12:00:00Z');
const base = { status: 'published' as const, scheduled_at: null, accepts_applications: true, application_deadline: null };

test('deadline is the last day applications are accepted (UTC date)', () => {
  assert.equal(deadlinePassed(null, now), false);
  assert.equal(deadlinePassed('2026-12-10', now), false);   // today still open
  assert.equal(deadlinePassed('2026-12-09', now), true);
});

test('jobAcceptsApplications needs: live + switched on + not past deadline', () => {
  assert.equal(jobAcceptsApplications(base, now), true);
  assert.equal(jobAcceptsApplications({ ...base, accepts_applications: false }, now), false);
  assert.equal(jobAcceptsApplications({ ...base, application_deadline: '2026-12-09' }, now), false);
  assert.equal(jobAcceptsApplications({ ...base, status: 'draft' }, now), false);
  assert.equal(jobAcceptsApplications({ ...base, status: 'unpublished' }, now), false);
  assert.equal(jobAcceptsApplications({ ...base, status: 'scheduled', scheduled_at: '2026-12-11T00:00:00Z' }, now), false);
  assert.equal(jobAcceptsApplications({ ...base, status: 'scheduled', scheduled_at: '2026-12-10T00:00:00Z' }, now), true);
});

const d = (over: Partial<QuestionDraft>): QuestionDraft => ({ key: 'k', type: 'textarea', label: 'Why?', optionsText: '', ...over });

test('question validation gives the editor a clear first problem', () => {
  assert.equal(validateQuestionDrafts([]), null);
  assert.equal(validateQuestionDrafts([d({})]), null);
  assert.match(validateQuestionDrafts([d({ label: '  ' })]) ?? '', /Question 1 needs text/);
  assert.match(validateQuestionDrafts([d({}), d({ type: 'select', optionsText: 'only one' })]) ?? '', /Question 2 needs 2 to 8 options/);
  assert.match(validateQuestionDrafts([d({ type: 'select', optionsText: Array(9).fill('x').join('\n') })]) ?? '', /2 to 8/);
  assert.equal(validateQuestionDrafts([d({ type: 'select', optionsText: 'a\nb\n\n' })]), null);
  assert.match(validateQuestionDrafts(Array.from({ length: 21 }, () => d({}))) ?? '', /at most 20/);
});

test('questions are named q1..qN by position and keep options only for multiple choice', () => {
  const out = questionsFromDrafts([d({ label: ' First ' }), d({ type: 'select', label: 'Pick', optionsText: 'a\n b \n' })]);
  assert.deepEqual(out, [
    { name: 'q1', type: 'textarea', label: 'First' },
    { name: 'q2', type: 'select', label: 'Pick', options: ['a', 'b'] },
  ]);
  // round trip
  assert.deepEqual(questionsFromDrafts(draftsFromQuestions(out)), out);
});

test('list helpers', () => {
  assert.deepEqual(linesOf(' a \n\n b\n'), ['a', 'b']);
  assert.equal(validateLines('X', ['ok']), null);
  assert.match(validateLines('X', ['y'.repeat(301)]) ?? '', /300/);
  assert.match(validateLines('X', Array(31).fill('a')) ?? '', /at most 30/);
});

test('publishing a job refreshes the careers page', () => {
  assert.deepEqual(revalidationTargets('cms_jobs', null), { paths: ['/careers'], tags: ['cms:jobs'] });
  assert.deepEqual(revalidationTargets('cms_jobs', 'whatever'), { paths: ['/careers'], tags: ['cms:jobs'] });
});
