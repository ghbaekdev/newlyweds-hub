import assert from 'node:assert/strict';
import test from 'node:test';

import { housingNoticeSnapshot } from './housingNoticeSnapshot.ts';
import { savedNoticeChanged } from './savedNoticeChanged.ts';

const notice = {
  slug: 'lh-2',
  recruitmentId: 'lh-1',
  title: '모집공고',
  pdfStatus: 'parsed',
  pdfUrl: 'https://apply.lh.or.kr/1',
  pdfHash: 'a',
};

test('notices a replaced document of the same recruitment', () => {
  const saved = housingNoticeSnapshot(notice);
  assert.deepEqual(Object.keys(saved), ['recruitment', 'version']);
  assert.equal(savedNoticeChanged(saved, notice), false);
  assert.equal(savedNoticeChanged(saved, { ...notice, pdfHash: 'b' }), true);
  assert.equal(
    savedNoticeChanged(saved, { ...notice, recruitmentId: 'other', pdfHash: 'b' }),
    false,
  );
});

test('does not compare while the document is unsettled or without a comparable snapshot', () => {
  const saved = housingNoticeSnapshot(notice);
  const pending = { ...notice, pdfStatus: 'correction_pending' };
  assert.equal(savedNoticeChanged(saved, pending), false);
  assert.equal(housingNoticeSnapshot(pending), undefined);
  assert.equal(savedNoticeChanged({ ...saved, version: 'old', values: [] }, notice), false);
  assert.equal(savedNoticeChanged(null, notice), false);
  assert.equal(savedNoticeChanged(saved, undefined), false);
});
