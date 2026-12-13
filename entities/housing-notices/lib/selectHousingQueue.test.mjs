import assert from 'node:assert/strict';
import test from 'node:test';

import { housingDocumentVersion } from './housingDocuments.ts';
import { selectHousingQueue, submissionOutcome } from './selectHousingQueue.ts';

const now = Date.parse('2026-12-12T17:00:00+09:00');
const notice = (slug, fields) => ({
  slug,
  title: slug,
  kind: '임대',
  pdfStatus: 'parsed',
  pdfUrl: `https://www.gh.or.kr/${slug}.pdf`,
  pdfHash: 'a'.repeat(64),
  regions: ['경기도 구리시'],
  announceDate: '2026-12-01',
  startsOn: '2026-12-10',
  endsOn: '2026-12-20',
  ...fields,
});
const row = (item) => ({ notice_slug: item.slug, document_version: housingDocumentVersion(item) });
const input = (fields) => ({
  notices: [notice('gh-1')],
  details: [],
  rejections: [],
  now,
  publishedToday: 0,
  ...fields,
});
const slugs = (fields) => selectHousingQueue(input(fields)).map(({ slug }) => slug);

test('queues notices that have no detail for their current documents', () => {
  const current = notice('gh-1');
  const previous = notice('gh-1', { pdfHash: 'b'.repeat(64) });
  assert.deepEqual(slugs(), ['gh-1']);
  assert.deepEqual(slugs({ details: [row(current)] }), []);
  assert.deepEqual(slugs({ details: [row(previous)] }), ['gh-1']);
  assert.deepEqual(slugs({ notices: [notice('gh-1', { pdfStatus: 'pending' })] }), []);
  assert.deepEqual(slugs({ notices: [notice('gh-1', { regions: ['부산광역시'] })] }), []);
});

test('stops after three rejections of the same documents', () => {
  const current = row(notice('gh-1'));
  const previous = row(notice('gh-1', { pdfHash: 'b'.repeat(64) }));
  assert.deepEqual(slugs({ rejections: [current, current] }), ['gh-1']);
  assert.deepEqual(slugs({ rejections: [current, current, current] }), []);
  assert.deepEqual(slugs({ rejections: [previous, previous, previous] }), ['gh-1']);
});

test('hands out what is left of the daily limit, closest deadline first', () => {
  const notices = [
    notice('undated', { startsOn: null, endsOn: null }),
    ...Array.from({ length: 12 }, (_, index) =>
      notice(`gh-${index}`, { endsOn: `2026-12-${30 - index}` }),
    ),
  ];
  assert.equal(slugs({ notices }).length, 10);
  assert.deepEqual(slugs({ notices, publishedToday: 8 }), ['gh-11', 'gh-10']);
  assert.deepEqual(slugs({ notices, publishedToday: 12 }), []);
  assert.deepEqual(slugs({ notices: notices.slice(0, 2) }), ['gh-0', 'undated']);
});

test('sale notices outside the capital area wait behind the others', () => {
  const busan = notice('busan', {
    kind: '분양',
    regions: ['부산광역시 해운대구'],
    endsOn: '2026-12-13',
  });
  const rentals = Array.from({ length: 10 }, (_, index) => notice(`gh-${index}`));
  assert.ok(!slugs({ notices: [busan, ...rentals] }).includes('busan'));
  assert.deepEqual(slugs({ notices: [busan, ...rentals.slice(0, 2)] }), ['gh-0', 'gh-1', 'busan']);
});

test('hands out the whole backlog when the daily limit is lifted', () => {
  const notices = Array.from({ length: 12 }, (_, index) => notice(`gh-${index}`));
  assert.equal(slugs({ notices, publishedToday: 10, limit: Infinity }).length, 12);
});

test('a result written from other documents is neither published nor counted', () => {
  const current = notice('gh-1');
  const previous = row(notice('gh-1', { documentRevision: 'old', pdfHash: 'b'.repeat(64) }));
  assert.equal(submissionOutcome(input(), 'gh-1', previous.document_version), 'stale');
  assert.equal(submissionOutcome(input(), 'gh-1', undefined), 'stale');
  assert.equal(
    submissionOutcome(input({ details: [row(current)] }), 'gh-1', previous.document_version),
    'stale',
  );
});

test('a repeated submission of published documents is not a new attempt', () => {
  const current = notice('gh-1');
  const version = housingDocumentVersion(current);
  assert.equal(submissionOutcome(input(), 'gh-1', version), 'accept');
  assert.equal(submissionOutcome(input({ details: [row(current)] }), 'gh-1', version), 'published');
  assert.equal(submissionOutcome(input(), 'gh-404', version), 'closed');
  assert.equal(
    submissionOutcome(
      input({ notices: [notice('gh-1', { endsOn: '2026-12-01' })] }),
      'gh-1',
      version,
    ),
    'closed',
  );
  const rejected = row(current);
  assert.equal(
    submissionOutcome(input({ rejections: [rejected, rejected, rejected] }), 'gh-1', version),
    'closed',
  );
});
