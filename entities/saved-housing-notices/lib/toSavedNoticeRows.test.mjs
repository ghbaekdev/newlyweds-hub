import assert from 'node:assert/strict';
import test from 'node:test';

import { ApplicationStatus } from '../../housing-notices/model/applicationStatus.ts';
import { MyhomePdfStatus } from '../../housing-notices/model/myhomeCatalog.ts';
import { SavedNoticeCorrection, SavedNoticeStatus } from '../model/savedNoticeRow.ts';
import { toSavedNoticeRows } from './toSavedNoticeRows.ts';

const NOW = Date.parse('2026-12-13T12:00:00+09:00');

const item = (slug, over = {}) => ({
  slug,
  title: `현재 ${slug}`,
  regions: ['서울특별시|서초구'],
  pdfStatus: MyhomePdfStatus.PARSED,
  startsOn: '2026-12-01',
  endsOn: '2026-12-31',
  ...over,
});
const saved = (slug, over = {}) => ({
  notice_slug: slug,
  title: `저장 ${slug}`,
  kind: '임대',
  location: '저장 지역',
  ...over,
});

test('matches a saved notice to the current one and reads its status', () => {
  const [row] = toSavedNoticeRows([saved('a')], { notices: [item('a')] }, [], NOW);
  assert.equal(row.title, '현재 a');
  assert.equal(row.location, '서울특별시|서초구');
  assert.equal(row.status, ApplicationStatus.OPEN);
  assert.equal(row.correction, undefined);
  assert.equal(row.changed, false);
  assert.equal(row.detailHref, '/housing/a');
});

test('merges aliases of one recruitment and keeps the first official url found', () => {
  const notices = [item('old', { duplicateOf: 'new' }), item('new', { recruitmentId: 'r1' })];
  const rows = toSavedNoticeRows(
    [saved('old'), saved('new', { official_url: 'https://x' })],
    { notices },
    [],
    NOW,
  );
  assert.equal(rows.length, 1);
  assert.equal(rows[0].notice_slug, 'new');
  assert.equal(rows[0].official_url, 'https://x');
});

test('cancelled, correcting, unverified and unknown notices', () => {
  const cancelled = toSavedNoticeRows(
    [saved('a')],
    { notices: [item('a', { pdfStatus: MyhomePdfStatus.CANCELLED })] },
    [],
    NOW,
  )[0];
  assert.equal(cancelled.status, SavedNoticeStatus.CANCELLED);

  const correcting = toSavedNoticeRows(
    [saved('a')],
    { notices: [item('a', { pdfStatus: MyhomePdfStatus.CORRECTION_PENDING })] },
    [],
    NOW,
  )[0];
  assert.equal(correcting.status, SavedNoticeStatus.NEEDS_CHECK);
  assert.equal(correcting.correction, SavedNoticeCorrection.PENDING);

  const revised = toSavedNoticeRows(
    [saved('a')],
    { notices: [item('a', { documentRevision: 'r2' })] },
    [],
    NOW,
  )[0];
  assert.equal(revised.correction, SavedNoticeCorrection.CORRECTED);

  const unverified = toSavedNoticeRows(
    [saved('a')],
    { notices: [item('a')], verificationUnavailable: true },
    [],
    NOW,
  )[0];
  assert.equal(unverified.status, SavedNoticeStatus.NEEDS_CHECK);
  assert.equal(unverified.detailHref, '/housing/a');

  const unknown = toSavedNoticeRows([saved('gone')], undefined, [], NOW)[0];
  assert.equal(unknown.title, '저장 gone');
  assert.equal(unknown.location, '저장 지역');
  assert.equal(unknown.status, SavedNoticeStatus.NEEDS_CHECK);
  assert.equal(unknown.detailHref, undefined);
});
