import assert from 'node:assert/strict';
import test from 'node:test';

import { getPublishedHousingDetail } from './getPublishedHousingDetail.ts';

test('reads detail only for the current usable PDF and matching official annexes', () => {
  const annex = {
    pdfUrl: 'https://apply.lh.or.kr/units.xlsx',
    pdfHash: 'b'.repeat(64),
    format: 'xlsx',
  };
  const detail = {
    pdfUrl: 'https://apply.lh.or.kr/recruitment.pdf',
    pdfHash: 'a'.repeat(64),
    annexes: [annex],
    sections: {},
  };
  const notice = {
    slug: 'rent-1',
    pdfStatus: 'parsed',
    pdfUrl: detail.pdfUrl,
    pdfHash: detail.pdfHash,
    pdfAnnexes: [{ ...annex, title: '공급주택목록' }],
  };
  const records = { 'rent-1': detail };
  assert.equal(getPublishedHousingDetail(notice, records), detail);
  for (const changes of [
    { pdfHash: 'c'.repeat(64) },
    { pdfStatus: 'failed' },
    { duplicateOf: 'rent-2' },
    { pdfAnnexes: [] },
    { pdfAnnexPending: true },
  ]) {
    assert.equal(getPublishedHousingDetail({ ...notice, ...changes }, records), undefined);
  }
});
